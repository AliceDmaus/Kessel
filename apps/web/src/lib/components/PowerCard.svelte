<script lang="ts">
  /**
   * Power, as the app puts it first: the appliance's state and the one button that switches it.
   * Remote start being off is said once, at the top of the device page.
   */
  import type { EntityDescriptor } from '$lib/api-types';
  import { controlText, type PowerControl } from '$lib/controls';
  import { Power } from '$lib/icons';
  import { enter } from '$lib/motion';

  const {
    control,
    busy,
    send,
    index = 0,
  }: {
    control: PowerControl;
    busy: boolean;
    send: (entity: EntityDescriptor, value: string, shown?: string) => void;
    index?: number;
  } = $props();
</script>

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
      {control.on
        ? controlText('controls.on')
        : control.entity.value === 'Standby'
          ? controlText('controls.standby')
          : controlText('controls.off')}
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
