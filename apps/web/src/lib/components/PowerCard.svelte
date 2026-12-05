<script lang="ts">
  /**
   * Power, as the app puts it first: the appliance's state and the one button that switches it,
   * with a reminder above it when the appliance refuses a start from here until remote start is
   * switched on at the appliance itself.
   */
  import type { EntityDescriptor } from '$lib/api-types';
  import { controlText, type PowerControl } from '$lib/controls';
  import { Power, TriangleAlert } from '$lib/icons';
  import { enter } from '$lib/motion';

  const {
    control,
    blocked,
    busy,
    send,
    index = 0,
  }: {
    control: PowerControl;
    blocked: boolean;
    busy: boolean;
    send: (entity: EntityDescriptor, value: string, shown?: string) => void;
    index?: number;
  } = $props();
</script>

{#if blocked && control.on}
  <div
    class="glass flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold"
    data-testid="remote-start-blocked"
  >
    <span class="bg-warning/20 text-warning flex size-8 items-center justify-center rounded-full">
      <TriangleAlert class="size-4" aria-hidden="true" />
    </span>
    {controlText('controls.remoteStart')}
  </div>
{/if}

<section
  class="glass flex items-center justify-between gap-4 rounded-3xl border p-4"
  data-testid="power-control"
  in:enter|global={{ index }}
>
  <div class="flex min-w-0 flex-col">
    <span class="text-muted-foreground text-xs font-medium tracking-wide uppercase"
      >{controlText('controls.power')}</span
    >
    <span class="text-xl font-semibold tracking-tight" data-testid="power-state">
      {control.on ? controlText('controls.on') : controlText('controls.off')}
    </span>
  </div>
  <button
    type="button"
    data-testid="power-toggle"
    aria-pressed={control.on}
    disabled={busy}
    onclick={() => send(control.entity, control.next)}
    class={`press inline-flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold disabled:cursor-wait disabled:opacity-60 ${
      control.on
        ? 'bg-surface-strong hover:bg-card border'
        : 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_8px_24px_-8px_var(--primary)]'
    }`}
  >
    <Power class="size-4" aria-hidden="true" />
    {control.on ? controlText('controls.turnOff') : controlText('controls.turnOn')}
  </button>
</section>
