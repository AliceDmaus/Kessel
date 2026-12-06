<script lang="ts">
  /**
   * The appliance's recorded runs: this month's totals, then the latest runs with programme, when,
   * how long, the energy the meter counted and what it cost, and on a washer what it dosed.
   *
   * Refetched when the operation state changes, since a run is recorded when a programme ends.
   */
  import type { ApiClient } from '$lib/api';
  import type { EntityDescriptor, ProgramDescriptor, Run } from '$lib/api-types';
  import { History } from '$lib/icons';
  import { enter } from '$lib/motion';
  import { costText, kwhText, monthTotals, runDuration, runText, whenText } from '$lib/runs';

  const {
    api,
    slug,
    entities,
    programs,
    index = 0,
  }: {
    api: Pick<ApiClient, 'runs' | 'consumption'>;
    slug: string;
    entities: EntityDescriptor[];
    programs: ProgramDescriptor[];
    index?: number;
  } = $props();

  /** How many runs the card lists; the month's totals count them all. */
  const SHOWN = 8;

  let runs = $state<Run[]>([]);
  let metered = $state(true);

  const operation = $derived(
    entities.find((entity) => entity.feature_key?.endsWith('Status.OperationState') === true)
      ?.value ?? null,
  );
  const totals = $derived(monthTotals(runs));

  function fetchRuns(): void {
    void api
      .runs(slug)
      .then((list) => (runs = list))
      .catch(() => (runs = []));
  }

  /**
   * After the operation state changes, a run may just have ended: its energy arrives a few
   * seconds later and a washer's dosing about 90 s later, so the list is read again then.
   */
  const LATER_MS = [5_000, 100_000];

  $effect(() => {
    void operation;
    void slug;
    fetchRuns();
    const timers = LATER_MS.map((delay) => setTimeout(fetchRuns, delay));
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  });

  $effect(() => {
    void slug;
    void api
      .consumption()
      .then((settings) => (metered = settings.meters[slug] !== undefined))
      .catch(() => (metered = true));
  });

  function programme(run: Run): string {
    return (
      programs.find((program) => program.feature_key === run.program)?.label ??
      runText('runs.unknownProgramme')
    );
  }

  function details(run: Run): string {
    const parts = [runDuration(run)];
    if (run.energy_kwh !== null) parts.push(kwhText(run.energy_kwh));
    if (run.detergent_ml !== null) parts.push(runText('runs.detergent', { ml: run.detergent_ml }));
    if (run.softener_ml !== null) parts.push(runText('runs.softener', { ml: run.softener_ml }));
    if (!run.finished) parts.push(runText('runs.aborted'));
    return parts.join(' · ');
  }
</script>

<section
  class="glass flex flex-col gap-4 rounded-3xl border p-5"
  data-testid="runs"
  in:enter|global={{ index }}
>
  <span class="flex items-center gap-2 text-lg font-semibold tracking-tight">
    <History class="text-primary size-5" aria-hidden="true" />
    {runText('runs.title')}
  </span>

  {#if runs.length === 0}
    <p class="text-muted-foreground text-sm">{runText('runs.empty')}</p>
  {:else}
    <div
      class="bg-primary/10 text-primary flex flex-wrap items-baseline justify-between gap-2 rounded-2xl px-4 py-3 text-sm"
      data-testid="runs-month"
    >
      <span class="font-medium">{runText('runs.month', { runs: totals.runs })}</span>
      {#if totals.measured}
        <span class="font-semibold tabular-nums">
          {kwhText(totals.kwh)} · {costText(totals.cost)}
        </span>
      {/if}
    </div>

    <ul class="flex flex-col gap-2">
      {#each runs.slice(0, SHOWN) as run (run.started_ms)}
        <li
          class="bg-surface-strong/60 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3"
          data-testid="run"
        >
          <div class="flex min-w-0 flex-col">
            <span class="truncate text-sm font-semibold">{programme(run)}</span>
            <span class="text-muted-foreground truncate text-xs">
              {whenText(run.started_ms)} · {details(run)}
            </span>
          </div>
          {#if run.cost !== null}
            <span class="shrink-0 text-sm font-semibold tabular-nums">{costText(run.cost)}</span>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  {#if !metered}
    <p class="text-muted-foreground text-xs">{runText('runs.noMeter')}</p>
  {/if}
</section>
