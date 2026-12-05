//! Consumption per run: when a programme starts and ends, what it was, how much energy it took and
//! what that cost.
//!
//! Appliances report energy and water only as a forecast or not at all, so the energy comes from a
//! meter Home Assistant already has (a metering plug's `…_energy` sensor, in kWh or Wh), read at the
//! start and the end of a run; the price per kWh from a Home Assistant entity (an `input_number`,
//! or a tariff sensor). Which meter belongs to which appliance, and where the price is, is
//! [`ConsumptionSettings`].
//!
//! A run opens when the operation state turns `Run` and closes on `Finished` (finished) or on
//! `Ready`, `Inactive`, `Aborting` or `Error` (aborted). `Pause`, `DelayedStart` and
//! `ActionRequired` keep it open. The open run is stored too, so a restart in the middle of a
//! programme still closes it with the right start. A washer reports the detergent and softener the
//! run took shortly after it ends; [`RunStore::attach_dosing`] adds them then.
//!
//! Kept in `runs.json` beside the configuration file, the newest [`MAX_RUNS`] per appliance.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

use parking_lot::Mutex;
use serde::{Deserialize, Serialize};

use crate::types::{ConsumptionSettings, Run};

/// Overrides the stored price per kWh: `0.2735` or `0,2735`, in the currency's main unit.
pub const PRICE_ENV: &str = "HCDB_PRICE_PER_KWH";

/// A price as an operator writes it: a decimal comma or point, surrounding spaces and a trailing
/// currency sign allowed (`0,2735`, `0.2735 €`). `None` for anything else or a negative price.
#[must_use]
pub fn parse_price(text: &str) -> Option<f64> {
    let cleaned: String = text
        .trim()
        .trim_end_matches(['€', '$'])
        .trim()
        .replace(',', ".");
    let price: f64 = cleaned.parse().ok()?;
    (price.is_finite() && price >= 0.0).then_some(price)
}

/// A price entity's value in the main unit: `ct/kWh` is divided by 100.
#[must_use]
pub fn price_in_main_unit(value: f64, unit: Option<&str>) -> f64 {
    let cents = unit.is_some_and(|unit| {
        let unit = unit.trim().to_ascii_lowercase();
        unit.starts_with("ct") || unit.starts_with("cent")
    });
    if cents { value / 100.0 } else { value }
}

/// How many finished runs are kept per appliance.
pub const MAX_RUNS: usize = 200;

/// A run that has started and not yet ended.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct OpenRun {
    /// When it started, milliseconds since the Unix epoch.
    pub started_ms: u64,
    /// The programme's key, when the appliance had reported it.
    pub program: Option<String>,
    /// The meter's reading at the start, in kWh.
    pub meter_start: Option<f64>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct RunFile {
    #[serde(default)]
    settings: ConsumptionSettings,
    #[serde(default)]
    open: BTreeMap<String, OpenRun>,
    #[serde(default)]
    runs: BTreeMap<String, Vec<Run>>,
}

/// How a run ended: when, whether it finished, and the readings taken then.
#[derive(Debug, Clone, PartialEq)]
pub struct RunEnd {
    /// When it ended, milliseconds since the Unix epoch.
    pub at_ms: u64,
    /// `true` when it finished rather than being aborted.
    pub finished: bool,
    /// The programme, for a run whose start did not know it yet.
    pub program: Option<String>,
    /// The meter's reading at the end, in kWh.
    pub meter: Option<f64>,
    /// The price per kWh.
    pub price: Option<f64>,
}

/// What a new operation state means for a run.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Transition {
    /// A run starts now.
    Opens,
    /// The open run ends; `true` when it finished rather than being aborted.
    Closes { finished: bool },
    /// Nothing changes.
    Nothing,
}

/// What `state` means while a run is (`open`) or is not open.
#[must_use]
pub fn transition(state: &str, open: bool) -> Transition {
    match (state, open) {
        ("Run", false) => Transition::Opens,
        ("Finished", true) => Transition::Closes { finished: true },
        ("Ready" | "Inactive" | "Aborting" | "Error", true) => {
            Transition::Closes { finished: false }
        }
        _ => Transition::Nothing,
    }
}

/// The consumption settings and every appliance's runs.
#[derive(Debug)]
pub struct RunStore {
    path: Option<PathBuf>,
    file: Mutex<RunFile>,
}

impl RunStore {
    /// A store kept only in memory (tests, and a daemon without a data directory).
    #[must_use]
    pub fn in_memory() -> Self {
        Self {
            path: None,
            file: Mutex::new(RunFile::default()),
        }
    }

    /// The store kept in `path`, read now; a missing or unreadable file starts empty.
    #[must_use]
    pub fn at(path: PathBuf) -> Self {
        let file = std::fs::read(&path).map_or_else(
            |_| RunFile::default(),
            |bytes| {
                serde_json::from_slice(&bytes).unwrap_or_else(|error| {
                    tracing::warn!(%error, "runs file is not readable; starting without history");
                    RunFile::default()
                })
            },
        );
        Self {
            path: Some(path),
            file: Mutex::new(file),
        }
    }

    /// The runs file that sits beside a configuration file.
    #[must_use]
    pub fn beside(config_file: &Path) -> PathBuf {
        config_file
            .parent()
            .unwrap_or_else(|| Path::new("."))
            .join("runs.json")
    }

    /// The meters and the price, with the price `HCDB_PRICE_PER_KWH` sets.
    #[must_use]
    pub fn settings(&self) -> ConsumptionSettings {
        let mut settings = self.file.lock().settings.clone();
        settings.price_from_env = std::env::var(PRICE_ENV)
            .ok()
            .filter(|text| parse_price(text).is_some());
        settings
    }

    /// The fixed price per kWh: the environment's, else the stored one.
    #[must_use]
    pub fn fixed_price(&self) -> Option<f64> {
        let settings = self.settings();
        settings
            .price_from_env
            .or(settings.price_per_kwh)
            .as_deref()
            .and_then(parse_price)
    }

    /// Replaces the meters and the price entity.
    ///
    /// # Errors
    ///
    /// When the file cannot be written.
    pub fn set_settings(&self, settings: ConsumptionSettings) -> std::io::Result<()> {
        let mut file = self.file.lock();
        file.settings = settings;
        let written = self.persist(&file);
        drop(file);
        written
    }

    /// An appliance's runs, newest first.
    #[must_use]
    pub fn runs(&self, slug: &str) -> Vec<Run> {
        let mut runs = self.file.lock().runs.get(slug).cloned().unwrap_or_default();
        runs.reverse();
        runs
    }

    /// Whether a run is open on this appliance.
    #[must_use]
    pub fn is_open(&self, slug: &str) -> bool {
        self.file.lock().open.contains_key(slug)
    }

    /// Opens a run.
    pub fn open(&self, slug: &str, run: OpenRun) {
        let mut file = self.file.lock();
        file.open.insert(slug.to_owned(), run);
        self.persist_logged(&file);
        drop(file);
    }

    /// Closes the open run and returns it as stored; `None` when none was open.
    pub fn close(&self, slug: &str, end: RunEnd) -> Option<Run> {
        let mut file = self.file.lock();
        let open = file.open.remove(slug)?;
        let energy_kwh = match (open.meter_start, end.meter) {
            (Some(start), Some(stop)) if stop >= start => Some(round(stop - start, 3)),
            _ => None,
        };
        let run = Run {
            started_ms: open.started_ms,
            ended_ms: end.at_ms,
            program: open.program.or(end.program),
            finished: end.finished,
            energy_kwh,
            cost: energy_kwh
                .zip(end.price)
                .map(|(kwh, price)| round(kwh * price, 2)),
            detergent_ml: None,
            softener_ml: None,
        };
        let list = file.runs.entry(slug.to_owned()).or_default();
        list.push(run.clone());
        if list.len() > MAX_RUNS {
            let excess = list.len() - MAX_RUNS;
            list.drain(..excess);
        }
        self.persist_logged(&file);
        drop(file);
        Some(run)
    }

    /// Adds the detergent and softener a washer reports after a run to its latest run.
    pub fn attach_dosing(&self, slug: &str, detergent_ml: Option<f64>, softener_ml: Option<f64>) {
        let mut file = self.file.lock();
        let Some(run) = file.runs.get_mut(slug).and_then(|list| list.last_mut()) else {
            return;
        };
        run.detergent_ml = detergent_ml.filter(|ml| *ml > 0.0);
        run.softener_ml = softener_ml.filter(|ml| *ml > 0.0);
        self.persist_logged(&file);
        drop(file);
    }

    fn persist_logged(&self, file: &RunFile) {
        if let Err(error) = self.persist(file) {
            tracing::warn!(%error, "runs could not be saved");
        }
    }

    fn persist(&self, file: &RunFile) -> std::io::Result<()> {
        let Some(path) = &self.path else {
            return Ok(());
        };
        let bytes = serde_json::to_vec_pretty(file).map_err(std::io::Error::other)?;
        let staged = path.with_extension("json.tmp");
        std::fs::write(&staged, bytes)?;
        std::fs::rename(&staged, path)
    }
}

/// `value` rounded to `places` decimals.
fn round(value: f64, places: i32) -> f64 {
    let scale = 10_f64.powi(places);
    (value * scale).round() / scale
}

// ---------------------------------------------------------------------------------------------
// The tracker: follows every appliance's operation state on the trace bus.
// ---------------------------------------------------------------------------------------------

/// The operation state's key, the same on every Home Connect appliance.
const OPERATION_STATE: &str = "BSH.Common.Status.OperationState";

/// How long after a run ends a washer has reported what it dosed.
const DOSING_DELAY: std::time::Duration = std::time::Duration::from_secs(90);

/// Starts the tracker. It runs for the daemon's life and never writes to an appliance.
#[must_use]
pub fn spawn_tracker(state: crate::state::AppState) -> tokio::task::JoinHandle<()> {
    tokio::spawn(async move {
        let mut events = state.bus().subscribe();
        loop {
            match events.recv().await {
                Ok(event) => on_event(&state, &event).await,
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {}
                Err(tokio::sync::broadcast::error::RecvError::Closed) => return,
            }
        }
    })
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |since| {
            u64::try_from(since.as_millis()).unwrap_or(u64::MAX)
        })
}

/// The value the appliance holds now for the feature whose key ends with `suffix`.
fn current(state: &crate::state::AppState, slug: &str, suffix: &str) -> Option<String> {
    let entry = state.devices().entry(slug)?;
    let shadow = state.shadows().shadow(slug);
    entry
        .entity_descriptors(shadow.as_deref())
        .into_iter()
        .find(|entity| {
            entity
                .feature_key
                .as_deref()
                .is_some_and(|key| key.ends_with(suffix))
        })?
        .value
        .filter(|value| !value.is_empty() && value != "0")
}

/// A Home Assistant entity's number, `None` when it cannot be read (logged).
async fn read_number(entity: Option<String>) -> Option<crate::hassio::NumericState> {
    let entity = entity?;
    match crate::hassio::fetch_numeric_state(&entity).await {
        Ok(state) => Some(state),
        Err(error) => {
            tracing::debug!(%entity, %error, "consumption: entity not readable");
            None
        }
    }
}

/// The appliance's meter reading in kWh.
async fn read_meter(state: &crate::state::AppState, slug: &str) -> Option<f64> {
    let reading = read_number(state.runs().settings().meters.get(slug).cloned()).await?;
    let wh = reading
        .unit
        .as_deref()
        .is_some_and(|unit| unit.eq_ignore_ascii_case("wh"));
    Some(if wh {
        reading.value / 1000.0
    } else {
        reading.value
    })
}

async fn on_event(state: &crate::state::AppState, event: &hc_core::trace::TraceEvent) {
    if event.target != crate::live_transport::VALUE_TARGET {
        return;
    }
    let field = |name: &str| event.fields.get(name).map(String::as_str);
    let (Some(slug), Some(uid), Some(value)) = (
        field(crate::types::VALUE_DEVICE_FIELD),
        field(crate::types::VALUE_UID_FIELD),
        field(crate::types::VALUE_FIELD),
    ) else {
        return;
    };
    let Some(entry) = state.devices().entry(slug) else {
        return;
    };
    let is_operation = entry
        .model
        .entity_by_key(OPERATION_STATE)
        .is_some_and(|entity| uid == entity.uid.to_string());
    if !is_operation {
        return;
    }
    let runs = state.runs();
    match transition(value, runs.is_open(slug)) {
        Transition::Nothing => {}
        Transition::Opens => {
            let program = current(state, slug, "Root.ActiveProgram");
            let meter_start = read_meter(state, slug).await;
            runs.open(
                slug,
                OpenRun {
                    started_ms: now_ms(),
                    program,
                    meter_start,
                },
            );
            tracing::info!(device = slug, "consumption: run started");
        }
        Transition::Closes { finished } => {
            let program = current(state, slug, "Root.ActiveProgram");
            let meter_end = read_meter(state, slug).await;
            // The entity wins when it reads; otherwise the fixed price.
            let price = read_number(runs.settings().price_entity)
                .await
                .map(|price| price_in_main_unit(price.value, price.unit.as_deref()))
                .or_else(|| runs.fixed_price());
            let closed = runs.close(
                slug,
                RunEnd {
                    at_ms: now_ms(),
                    finished,
                    program,
                    meter: meter_end,
                    price,
                },
            );
            tracing::info!(
                device = slug,
                finished,
                recorded = closed.is_some(),
                "consumption: run ended"
            );
            let washes = entry
                .model
                .entity_by_key("LaundryCare.Washer.Status.Detergent.Last.Consumed")
                .is_some();
            if closed.is_some() && washes {
                tokio::spawn(attach_dosing_later(state.clone(), slug.to_owned()));
            }
        }
    }
}

/// Adds what a washer dosed to its latest run, once it has reported it.
async fn attach_dosing_later(state: crate::state::AppState, slug: String) {
    tokio::time::sleep(DOSING_DELAY).await;
    let ml =
        |suffix: &str| current(&state, &slug, suffix).and_then(|value| value.parse::<f64>().ok());
    state.runs().attach_dosing(
        &slug,
        ml("Detergent.Last.Consumed"),
        ml("Softener.Last.Consumed"),
    );
}

#[cfg(test)]
mod tests {
    use super::{OpenRun, RunEnd, RunStore, Transition, transition};

    #[test]
    fn a_price_is_read_with_a_comma_or_a_point() {
        assert_eq!(super::parse_price("0,2735"), Some(0.2735));
        assert_eq!(super::parse_price(" 0.2735 € "), Some(0.2735));
        assert_eq!(super::parse_price("-1"), None);
        assert_eq!(super::parse_price("cheap"), None);
        assert!((super::price_in_main_unit(27.35, Some("ct/kWh")) - 0.2735).abs() < 1e-9);
        assert!((super::price_in_main_unit(0.2735, Some("EUR/kWh")) - 0.2735).abs() < 1e-9);
    }

    #[test]
    fn a_run_opens_on_run_and_closes_on_finished_or_an_abort() {
        assert_eq!(transition("Run", false), Transition::Opens);
        assert_eq!(transition("Run", true), Transition::Nothing);
        assert_eq!(transition("Pause", true), Transition::Nothing);
        assert_eq!(
            transition("Finished", true),
            Transition::Closes { finished: true }
        );
        assert_eq!(
            transition("Ready", true),
            Transition::Closes { finished: false }
        );
        assert_eq!(transition("Ready", false), Transition::Nothing);
    }

    #[test]
    fn energy_and_cost_come_from_the_meter_and_the_price() {
        let store = RunStore::in_memory();
        store.open(
            "washer",
            OpenRun {
                started_ms: 1_000,
                program: Some("Cotton".to_owned()),
                meter_start: Some(188.870),
            },
        );
        assert!(store.is_open("washer"));
        let run = store
            .close(
                "washer",
                RunEnd {
                    at_ms: 9_000,
                    finished: true,
                    program: None,
                    meter: Some(190.120),
                    price: Some(0.2735),
                },
            )
            .expect("closed");
        assert_eq!(run.energy_kwh, Some(1.25));
        assert_eq!(run.cost, Some(0.34));
        assert_eq!(run.program.as_deref(), Some("Cotton"));
        assert!(!store.is_open("washer"));
        store.attach_dosing("washer", Some(70.0), Some(0.0));
        let runs = store.runs("washer");
        let stored = runs.first().expect("one run");
        assert_eq!(stored.detergent_ml, Some(70.0));
        assert_eq!(stored.softener_ml, None);
    }

    #[test]
    fn without_a_meter_a_run_is_still_recorded() {
        let store = RunStore::in_memory();
        store.open(
            "dishwasher",
            OpenRun {
                started_ms: 1,
                program: None,
                meter_start: None,
            },
        );
        let run = store
            .close(
                "dishwasher",
                RunEnd {
                    at_ms: 2,
                    finished: false,
                    program: Some("Eco50".to_owned()),
                    meter: None,
                    price: Some(0.3),
                },
            )
            .expect("closed");
        assert_eq!(run.energy_kwh, None);
        assert_eq!(run.cost, None);
        assert_eq!(run.program.as_deref(), Some("Eco50"));
        assert!(!run.finished);
    }
}
