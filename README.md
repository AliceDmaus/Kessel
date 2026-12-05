<p align="center"><img src="homeconnect-docker-bridge/logo.png" alt="HomeConnect Docker Bridge" width="460"></p>

# HomeConnect Docker Bridge

Lokale Steuerung von **Home-Connect-Geräten** (Bosch, Siemens, Neff, Gaggenau) für Home Assistant.
Sie läuft ohne Cloud und braucht im Betrieb kein Konto.

> **Inoffiziell.** Dieses Projekt steht in keiner Verbindung zur BSH Hausgeräte GmbH. Home Connect
> ist eine Marke der BSH Hausgeräte GmbH.

Die Bridge spricht jedes Gerät direkt im Heimnetz an und hält eine Verbindung offen. Sie stellt drei
Dinge bereit:

- **Home Assistant über MQTT-Discovery.** Sensoren, Schalter, Auswahlen, Zahlen und Knöpfe
  erscheinen von selbst, mit stabilen Entity-IDs für Automationen.
- **Eine Weboberfläche.** Sie ist auf Deutsch und auf Englisch verfügbar und ist wie die Home
  Connect App aufgebaut. Dort werden Geräte eingebunden und Werte live angezeigt, und Programme,
  Optionen und Einstellungen lassen sich bedienen.
- **Einen Protokoll-Inspektor.** Er zeigt jede Nachricht in beide Richtungen, Schlüssel sind
  geschwärzt.

Beide Übertragungswege des Protokolls werden unterstützt: TLS-PSK (`wss://…:443`, die meisten
Geräte) und die AES-verschlüsselte WebSocket-Verbindung (`ws://…:80`).

## Herkunft

Das hier ist ein Fork von **[Kessel](https://github.com/ediiiz/Kessel)** von Ediz Tefenlilioglu.
Er ist auf den eigenen Haushalt zugeschnitten (Bosch-Waschtrockner, Siemens-Kühl-Gefrierkombination,
Siemens-Spülmaschine) und weicht in folgenden Punkten vom Original ab:

- **Name und Kennungen:** Add-on, MQTT-Basis `homeconnect/` und Geräte-IDs `homeconnect_<gerät>`.
- **Bedienung wie in der Home Connect App:**
  - Ein/Aus.
  - Programmoptionen: Temperatur und Drehzahl mit − und +, Optionen als Schalter, „Erweitert“ mit
    Auswahl (Flecken, Extra Spülen, Einweichen).
  - Start- oder Endzeit, Temperaturen.
  - Beim Kühlschrank Karten für Modi, Einstellungen und Beleuchtung.
- **i-DOS-Karte:** Inhalt, Nutzung im Programm, Dosiermenge und Hinweis zum Nachfüllen.
- **Eigene Vorlagen:** Programm mit allen Optionen unter einem Namen speichern und mit einem Tipp
  starten, auch als Knopf in Home Assistant.
- **Verbrauch pro Lauf:** Start, Ende, Dauer, kWh und Kosten jedes Programms, gemessen mit dem
  Energiezähler der Mess-Steckdose aus Home Assistant; beim Waschtrockner auch Waschmittel und
  Weichspüler.
- **Deutsche Gerätekataloge** für Bosch WNC254AS0, Siemens KG49NSBBF und Siemens SN63EX14VE: Namen
  wie in der App, sinnvoll vorsortiert.
- **Nur noch ein Add-on.** Es wird bei jedem Stand auf `main` gebaut, der die Tests besteht.

Allgemeine Verbesserungen gehen als Pull Request an das Original zurück.

## Installation als Home-Assistant-Add-on

[![Repository zu Home Assistant hinzufügen](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FAliceDmaus%2Fhomeconnect-docker-bridge)

1. **Einstellungen → Add-ons → Add-on-Store → ⋮ → Repositories**, dort
   `https://github.com/AliceDmaus/homeconnect-docker-bridge` hinzufügen.
2. **HomeConnect Docker Bridge** installieren und starten. Für MQTT zusätzlich das Add-on
   **Mosquitto broker** installieren; die Bridge findet es selbst.
3. Die Oberfläche über die Seitenleiste öffnen und die Geräte einbinden (siehe unten).

## Gerät einbinden

Die Bridge braucht pro Gerät einmalig dessen **Profil-ZIP**. Es enthält die Schlüssel des Geräts
und seine Funktionsbeschreibung. So bekommst du es:

1. Am Rechner den
   [Home Connect Profile Downloader](https://github.com/bruestel/homeconnect-profile-downloader/releases/latest)
   für Windows, macOS oder Linux herunterladen. Er ist nicht signiert, das System warnt eventuell
   vor dem Öffnen.
2. Mit dem Konto anmelden, das du in der Home Connect App nutzt.
3. Das Programm speichert ein ZIP pro Gerät.

In der Oberfläche auf **Gerät hinzufügen** gehen, das ZIP ablegen, das erkannte Modell prüfen und
die IP-Adresse des Geräts eintragen. Die Bridge testet die Verbindung, bevor sie speichert. Gib den
Geräten im Router eine feste Adresse; die Bridge sucht sie nicht selbst.

Die Schlüssel aus dem ZIP liegen nur im Datenverzeichnis des Add-ons. Sie tauchen nie in Logs,
MQTT-Topics oder im Inspektor auf.

**Nach einem Werksreset oder neuem Koppeln** bekommt das Gerät neue Schlüssel. Dann das Profil neu
exportieren und unter demselben Namen erneut hochladen. Die Bridge erkennt das Gerät wieder, die
Entity-IDs bleiben gleich. Anschließend das Add-on einmal neu starten.

## Home Assistant

Jedes Gerät wird ein Gerät in Home Assistant, angekündigt unter
`homeassistant/device/homeconnect_<gerät>/config`. Die Bridge veröffentlicht:

| Topic | Inhalt |
|---|---|
| `homeconnect/<gerät>/availability` | `online` / `offline` (mit Last Will am Broker) |
| `homeconnect/<gerät>/connection_state` | Verbindungszustand des Geräts |
| `homeconnect/<gerät>/<Feature/Pfad>/state` | aktueller Wert, retained |
| `homeconnect/<gerät>/<Feature/Pfad>/set` | Wert schreiben (nur beschreibbare Funktionen) |
| `homeconnect/<gerät>/_control/start_program/set` | Programm starten: das im Payload genannte (`Dishcare.Dishwasher.Program.Eco50`) oder bei leerem Payload bzw. `true` das ausgewählte |
| `homeconnect/<gerät>/_control/stop_program/set` | laufendes Programm abbrechen |

Die alltäglichen Funktionen sind aktiviert und stehen vorne: Ein/Aus, Tür, Betriebszustand,
Programm, Restzeit und Ähnliches. Der Rest liegt unter *Konfiguration* und *Diagnose* und ist
zunächst deaktiviert, einen Klick entfernt. Auswahllisten nutzen die Werte des Geräts, also genau
das, was man zurückschreibt.

Nach einer Änderung zeigt Home Assistant den neuen Wert, sobald das Gerät ihn bestätigt. Lehnt das
Gerät ab, etwa weil die Option im aktuellen Programm nicht erlaubt ist, springt das Bedienelement
zurück. Der Grund steht dann im Log und in der Oberfläche.

> **Die Bridge kann auf jedem eingebundenen Gerät Programme starten und Einstellungen ändern, auch
> bei Kochfeldern und Backöfen.** Einen Nur-Lese-Modus gibt es nicht. Behandle MQTT-Topics und
> Oberfläche wie das Bedienfeld des Geräts. Den Fernstart muss man aus Sicherheitsgründen immer am
> Gerät selbst freigeben.

## Konfiguration

Einstellungen werden in der Oberfläche unter **Einstellungen** vorgenommen; ein Neustart übernimmt
sie. Umgebungsvariablen haben Vorrang:

| Variable | Standard | |
|---|---|---|
| `HCDB_PORT` | `8099` | HTTP-Port |
| `HCDB_LOG` | `info` | Log-Filter (`debug`, `info,hc_transport=debug`, …) |
| `HCDB_MQTT_HOST` / `_PORT` / `_USERNAME` / `_PASSWORD` | — | MQTT-Broker |
| `HCDB_MQTT_BASE` | `homeconnect` | Topic-Wurzel |
| `HCDB_MQTT_DISCOVERY` | `full` | `full` oder `curated` |
| `HCDB_CONFIGURATION_URL` | das Add-on-Panel | Link „Besuchen“ auf der Geräteseite in Home Assistant |
| `HCDB_PRICE_PER_KWH` | — | Strompreis pro kWh in Euro, mit Komma oder Punkt (`0,2735` oder `0.2735`); hat Vorrang vor dem Wert in den Einstellungen |
| `HCDB_REQUIRE_AUTH` | `false` | API-Token für Schreibzugriffe verlangen |
| `HCDB_CONFIG_FILE`, `HCDB_PROFILE_DIR`, `HCDB_TOKEN_FILE` | unter `/data` im Container | Speicherorte |

Als Add-on braucht MQTT normalerweise keine Einrichtung: Mit `mqtt_autodiscovery` fragt die Bridge
den Supervisor nach dem Broker von Home Assistant. Ein in den Einstellungen oder per Umgebung
gesetzter Broker hat Vorrang.

## Ohne Home Assistant

```sh
docker run -d --name homeconnect-bridge -p 8099:8099 -v homeconnect-data:/data \
  ghcr.io/alicedmaus/homeconnect-docker-bridge-amd64:beta
```

Die API ist ohne `HCDB_REQUIRE_AUTH=true` nicht abgesichert. Den Port nicht über das Heimnetz
hinaus freigeben.

## Entwicklung

Benötigt werden die Rust-Toolchain aus `rust-toolchain.toml`,
[just](https://github.com/casey/just) und [Bun](https://bun.sh).

```sh
just check      # fmt, clippy, Tests
just ci         # alles, was die CI ausführt, inklusive Weboberfläche
just build      # Weboberfläche, dann der Server, der sie einbettet
just sim        # ein simuliertes Gerät, zum Arbeiten ohne Hardware
```

Aufbau des Codes und Konventionen stehen in [CONTRIBUTING.md](./CONTRIBUTING.md), das
nachgebaute Home-Connect-Protokoll in [`docs/protocol/`](./docs/protocol/). Die Kataloge für eigene
Geräte liegen unter `apps/server/data/labels/models/<MARKE>/<MODELL>.toml`.

## Dank

An **Ediz Tefenlilioglu** für [Kessel](https://github.com/ediiiz/Kessel), auf dem dieses Projekt
vollständig aufbaut. Das Protokollwissen stammt aus
[hcpy](https://github.com/hcpy2-0/hcpy),
[homeconnect_websocket](https://github.com/chris-mc1/homeconnect_websocket) und
[go-homeconnect2mqtt](https://github.com/SukramJ/go-homeconnect2mqtt).

## Lizenz

[MIT](./LICENSE), wie das Original.
