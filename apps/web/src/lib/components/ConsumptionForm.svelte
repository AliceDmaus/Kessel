<script lang="ts">
  /**
   * Where consumption is measured: each appliance's energy meter in Home Assistant (a metering
   * plug's `…_energy` sensor) and the entity holding the price per kWh. With them, every run in an
   * appliance's history shows its kWh and cost. Takes effect at once, no restart.
   */
  import type { ApiClient } from '$lib/api';
  import type { ConsumptionSettings, DeviceSummary } from '$lib/api-types';
  import { deviceTitle } from '$lib/device-names';
  import { runText } from '$lib/runs';

  const { api }: { api: Pick<ApiClient, 'devices' | 'consumption' | 'saveConsumption'> } = $props();

  let devices = $state<DeviceSummary[]>([]);
  let price = $state('');
  let meters = $state<Record<string, string>>({});
  let busy = $state(false);
  let message = $state<{ text: string; bad: boolean } | null>(null);

  async function load(): Promise<void> {
    try {
      const [list, settings] = await Promise.all([api.devices(), api.consumption()]);
      devices = list;
      price = settings.price_entity ?? '';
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
      price_entity: price.trim() === '' ? null : price.trim(),
      meters: Object.fromEntries(
        Object.entries(meters)
          .map(([slug, id]) => [slug, id.trim()])
          .filter(([, id]) => id !== ''),
      ),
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

  const FIELD =
    'bg-surface-strong h-10 rounded-xl border px-3 font-mono text-sm placeholder:font-sans';
</script>

<form
  class="glass flex max-w-2xl flex-col gap-4 rounded-3xl border p-5"
  data-testid="consumption-settings"
  onsubmit={(event) => {
    event.preventDefault();
    void save();
  }}
>
  <div class="flex flex-col gap-1">
    <span class="text-lg font-semibold tracking-tight">{runText('runs.settingsTitle')}</span>
    <p class="text-muted-foreground text-sm">{runText('runs.settingsHint')}</p>
  </div>

  <label class="flex flex-col gap-1">
    <span class="text-sm font-medium">{runText('runs.priceEntity')}</span>
    <input
      data-testid="consumption-price"
      bind:value={price}
      placeholder="input_number.preis_pro_kwh"
      class={FIELD}
    />
  </label>

  {#each devices as device (device.slug)}
    <label class="flex flex-col gap-1">
      <span class="text-sm font-medium">
        {runText('runs.meterFor', { name: deviceTitle(device) })}
      </span>
      <input
        data-testid="consumption-meter"
        data-slug={device.slug}
        value={meters[device.slug] ?? ''}
        oninput={(event) => (meters = { ...meters, [device.slug]: event.currentTarget.value })}
        placeholder="sensor.…_energy"
        class={FIELD}
      />
    </label>
  {/each}

  <div class="flex flex-wrap items-center gap-3">
    <button
      type="submit"
      data-testid="consumption-save"
      disabled={busy}
      class="press bg-primary text-primary-foreground h-10 rounded-full px-5 text-sm font-semibold disabled:opacity-60"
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
