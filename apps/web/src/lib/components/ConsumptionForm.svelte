<script lang="ts">
  /**
   * Where consumption is measured. First every appliance that runs programmes, with the energy meter
   * it is plugged into, chosen from the meters Home Assistant has; then, once for all, the price
   * per kWh: a fixed amount, or an entity that holds it (which then wins). `HCDB_PRICE_PER_KWH`
   * overrides the fixed amount. Takes effect from the next run, no restart.
   */
  import type { ApiClient } from '$lib/api';
  import type { ConsumptionChoices, ConsumptionSettings, DeviceSummary } from '$lib/api-types';
  import { deviceTitle } from '$lib/device-names';
  import { runText } from '$lib/runs';
  import * as Select from '$lib/components/ui/select';

  const {
    api,
  }: {
    api: Pick<
      ApiClient,
      'devices' | 'programs' | 'consumption' | 'consumptionChoices' | 'saveConsumption'
    >;
  } = $props();

  let devices = $state<DeviceSummary[]>([]);
  let choices = $state<ConsumptionChoices>({ meters: [], prices: [] });
  let price = $state('');
  let priceEntity = $state('');
  let priceFromEnv = $state<string | null>(null);
  let meters = $state<Record<string, string>>({});
  let busy = $state(false);
  let message = $state<{ text: string; bad: boolean } | null>(null);

  /** Only appliances that run programmes have runs to measure; a fridge has none. */
  async function runningDevices(list: DeviceSummary[]): Promise<DeviceSummary[]> {
    const counted = await Promise.all(
      list.map(async (device) => ({
        device,
        programmes: (await api.programs(device.slug).catch(() => [])).length,
      })),
    );
    return counted.filter((entry) => entry.programmes > 0).map((entry) => entry.device);
  }

  async function load(): Promise<void> {
    try {
      const [list, settings, offered] = await Promise.all([
        api.devices(),
        api.consumption(),
        api.consumptionChoices().catch(() => ({ meters: [], prices: [] })),
      ]);
      devices = await runningDevices(list);
      choices = offered;
      price = settings.price_per_kwh ?? '';
      priceEntity = settings.price_entity ?? '';
      priceFromEnv = settings.price_from_env;
      meters = { ...settings.meters };
    } catch (error) {
      message = { text: error instanceof Error ? error.message : String(error), bad: true };
    }
  }

  $effect(() => {
    void load();
  });

  async function save(): Promise<void> {
    busy = true;
    message = null;
    const settings: ConsumptionSettings = {
      price_per_kwh: price.trim() === '' ? null : price.trim(),
      price_entity: priceEntity === '' ? null : priceEntity,
      price_from_env: null,
      meters: Object.fromEntries(Object.entries(meters).filter(([, id]) => id !== '')),
    };
    try {
      await api.saveConsumption(settings);
      message = { text: runText('runs.settingsSaved'), bad: false };
    } catch (error) {
      message = { text: error instanceof Error ? error.message : String(error), bad: true };
    } finally {
      busy = false;
    }
  }

  /** The select's value for "none": bits-ui needs a non-empty one. */
  const NONE = '__none__';

  function choiceLabel(list: ConsumptionChoices['meters'], id: string, empty: string): string {
    const choice = list.find((candidate) => candidate.entity_id === id);
    if (id === '') return empty;
    return choice === undefined ? id : `${choice.name} (${choice.unit ?? '—'})`;
  }

  /** The choices, plus the stored one when Home Assistant no longer lists it. */
  function options(list: ConsumptionChoices['meters'], current: string) {
    return current === '' || list.some((choice) => choice.entity_id === current)
      ? list
      : [{ entity_id: current, name: current, unit: null }, ...list];
  }

  /** The same look as the settings form above it. */
  const FIELD =
    'border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-lg border px-2.5 text-sm transition-colors focus-visible:ring-[3px] focus-visible:outline-none disabled:opacity-60';
  const LABEL = 'text-muted-foreground text-xs font-medium';
  const HEADING = 'text-xs font-semibold tracking-tight';
</script>

{#snippet picker(
  list: ConsumptionChoices['meters'],
  value: string,
  empty: string,
  pick: (id: string) => void,
  testid: string,
  slug: string | undefined,
)}
  <Select.Root
    type="single"
    value={value === '' ? NONE : value}
    onValueChange={(chosen) => pick(chosen === NONE ? '' : chosen)}
  >
    <Select.Trigger data-testid={testid} data-slug={slug} class="h-9 w-full">
      {choiceLabel(list, value, empty)}
    </Select.Trigger>
    <Select.Content>
      <Select.Group>
        <Select.Item value={NONE} label={empty}>{empty}</Select.Item>
        {#each list as choice (choice.entity_id)}
          <Select.Item value={choice.entity_id} label={choice.name}>
            {choice.name} ({choice.unit ?? '—'})
          </Select.Item>
        {/each}
      </Select.Group>
    </Select.Content>
  </Select.Root>
{/snippet}

<form
  class="glass flex max-w-2xl flex-col gap-4 rounded-3xl border p-5"
  data-testid="consumption-settings"
  onsubmit={(event) => {
    event.preventDefault();
    void save();
  }}
>
  <div class="flex flex-col gap-1">
    <h2 class="text-base font-semibold tracking-tight">{runText('runs.settingsTitle')}</h2>
    <p class="text-muted-foreground text-xs">{runText('runs.settingsHint')}</p>
  </div>

  <div class="flex flex-col gap-3">
    <span class={HEADING}>{runText('runs.devicesHeading')}</span>
    {#each devices as device (device.slug)}
      {@const current = meters[device.slug] ?? ''}
      <label class="flex flex-col gap-1">
        <span class={LABEL}>{deviceTitle(device)}</span>
        {@render picker(
          options(choices.meters, current),
          current,
          runText('runs.noMeterOption'),
          (id) => (meters = { ...meters, [device.slug]: id }),
          'consumption-meter',
          device.slug,
        )}
      </label>
    {/each}
  </div>

  <div class="flex flex-col gap-3">
    <span class={HEADING}>{runText('runs.priceHeading')}</span>
    <label class="flex flex-col gap-1">
      <span class={LABEL}>{runText('runs.priceFixed')}</span>
      <input
        data-testid="consumption-price"
        bind:value={price}
        inputmode="decimal"
        disabled={priceFromEnv !== null}
        placeholder="0,2735"
        class={FIELD}
      />
      <span class="text-muted-foreground text-xs">
        {priceFromEnv === null
          ? runText('runs.priceFormat')
          : runText('runs.priceFromEnv', { price: priceFromEnv })}
      </span>
    </label>
    <label class="flex flex-col gap-1">
      <span class={LABEL}>{runText('runs.priceEntity')}</span>
      {@render picker(
        options(choices.prices, priceEntity),
        priceEntity,
        runText('runs.noPriceEntity'),
        (id) => (priceEntity = id),
        'consumption-price-entity',
        undefined,
      )}
      <span class="text-muted-foreground text-xs">{runText('runs.priceEntityHint')}</span>
    </label>
  </div>

  <div class="flex flex-wrap items-center gap-3">
    <button
      type="submit"
      data-testid="consumption-save"
      disabled={busy}
      class="press bg-primary text-primary-foreground hover:bg-primary/90 h-9 rounded-lg px-4 text-sm font-medium disabled:opacity-60"
    >
      {runText('runs.save')}
    </button>
    {#if message !== null}
      <span class={`text-sm ${message.bad ? 'text-destructive' : 'text-success'}`}
        >{message.text}</span
      >
    {/if}
  </div>
</form>
