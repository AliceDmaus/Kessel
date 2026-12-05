<script lang="ts">
  /**
   * Everything the operator changes on the appliance below its programme card, laid out the way the
   * Home Connect app does: power, the programme's options (choices side by side, temperature and
   * spin speed with − and +, on/off options as buttons, the rest under "More"), the start or end
   * time, temperature setpoints, then the quick actions. One {@link WriteGate} carries every write:
   * confirmed first on an appliance that produces heat, sent at once elsewhere.
   */
  import type { EntityDescriptor } from '$lib/api-types';
  import { isHeating, optionLabel } from '$lib/appliance';
  import {
    controlText,
    loadRecommendation,
    powerControl,
    programmeOptions,
    remoteStartBlocked,
    setpoints,
    stepMember,
    stepNumber,
    timeControl,
  } from '$lib/controls';
  import { Minus, Plus, Power, TriangleAlert } from '$lib/icons';
  import { enter } from '$lib/motion';
  import { cn } from '$lib/utils.js';
  import { WriteGate, type Writer } from '$lib/write.svelte';
  import QuickActions from './QuickActions.svelte';
  import WriteConfirmation from './WriteConfirmation.svelte';

  const {
    entities,
    slug,
    role,
    write,
    index = 0,
  }: {
    entities: EntityDescriptor[];
    slug: string;
    role: string;
    write: Writer;
    index?: number;
  } = $props();

  const gate = new WriteGate();
  const confirmFirst = $derived(isHeating(role));
  const power = $derived(powerControl(entities));
  const options = $derived(programmeOptions(entities));
  const time = $derived(timeControl(entities));
  const temperatures = $derived(setpoints(entities));
  const load = $derived(loadRecommendation(entities));
  const blocked = $derived(remoteStartBlocked(entities));
  const anyOption = $derived(
    options.choices.length + options.steps.length + options.toggles.length > 0 || load !== null,
  );

  /** Half an hour, the step the app moves a start or end time by. */
  const TIME_STEP = 1800;

  function send(entity: EntityDescriptor, value: string, shown?: string): void {
    const proposed = {
      featureKey: entity.feature_key ?? '',
      value,
      label: `${entity.label} → ${shown ?? optionLabel(entity.option_labels, value)}`,
    };
    if (confirmFirst) {
      gate.propose(proposed);
    } else {
      void gate.send(slug, write, proposed);
    }
  }

  function memberText(entity: EntityDescriptor): string {
    return entity.value === null ? '—' : optionLabel(entity.option_labels, entity.value);
  }

  /** A clock time this many seconds from now, `18:37`. */
  function clockIn(seconds: number): string {
    return new Date(Date.now() + seconds * 1000).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function timeText(control: { entity: EntityDescriptor; kind: 'start' | 'end' }): string {
    const seconds = Number(control.entity.value);
    if (!Number.isFinite(seconds)) return '—';
    if (control.kind === 'start' && seconds === 0) return controlText('controls.now');
    return `${control.kind === 'end' ? 'ca. ' : ''}${clockIn(seconds)}`;
  }

  function timeStep(entity: EntityDescriptor, direction: -1 | 1): string | null {
    const step = entity.step !== null && entity.step >= TIME_STEP ? entity.step : TIME_STEP;
    return stepNumber({ ...entity, step }, direction);
  }

  const CARD = 'glass flex flex-col gap-4 rounded-3xl border p-5';
  const CHIP =
    'press inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium disabled:cursor-wait disabled:opacity-60';
  const ROUND =
    'press bg-surface-strong hover:bg-card flex size-9 items-center justify-center rounded-full border disabled:opacity-40';
</script>

{#snippet stepper(
  label: string,
  shown: string,
  down: string | null,
  up: string | null,
  onstep: (value: string) => void,
  testid: string,
)}
  <div class="flex items-center justify-between gap-3" data-testid={testid}>
    <span class="text-sm font-medium">{label}</span>
    <span class="bg-surface-strong flex items-center gap-1 rounded-full border p-1">
      <button
        type="button"
        class={ROUND}
        aria-label={controlText('controls.less')}
        disabled={gate.busy || down === null}
        onclick={() => down !== null && onstep(down)}
      >
        <Minus class="size-4" aria-hidden="true" />
      </button>
      <span class="min-w-24 px-2 text-center text-sm font-semibold tabular-nums">{shown}</span>
      <button
        type="button"
        class={ROUND}
        aria-label={controlText('controls.moreStep')}
        disabled={gate.busy || up === null}
        onclick={() => up !== null && onstep(up)}
      >
        <Plus class="size-4" aria-hidden="true" />
      </button>
    </span>
  </div>
{/snippet}

{#if blocked && power?.on === true}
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

{#if power !== null}
  {@const control = power}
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
      disabled={gate.busy}
      onclick={() => send(control.entity, control.next)}
      class={cn(
        'press inline-flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold disabled:cursor-wait disabled:opacity-60',
        control.on
          ? 'bg-surface-strong hover:bg-card border'
          : 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_8px_24px_-8px_var(--primary)]',
      )}
    >
      <Power class="size-4" aria-hidden="true" />
      {control.on ? controlText('controls.turnOff') : controlText('controls.turnOn')}
    </button>
  </section>
{/if}

{#if anyOption}
  <section class={CARD} data-testid="programme-options" in:enter|global={{ index: index + 1 }}>
    {#if load !== null}
      <p class="bg-primary/10 text-primary rounded-2xl px-4 py-3 text-sm" data-testid="load">
        {controlText('controls.load')}:
        <span class="font-semibold"
          >{controlText('controls.loadValue', { kg: load.toLocaleString() })}</span
        >
      </p>
    {/if}

    {#each options.choices as option (option.uid)}
      <div class="flex flex-col gap-2" data-testid="programme-option" data-key={option.feature_key}>
        <span class="text-muted-foreground text-xs font-medium">{option.label}</span>
        <div class="flex flex-wrap gap-2">
          {#each option.options as member (member)}
            {@const chosen = option.value === member}
            <button
              type="button"
              data-testid="programme-option-value"
              data-value={member}
              aria-pressed={chosen}
              disabled={gate.busy || chosen}
              onclick={() => send(option, member)}
              class={cn(
                CHIP,
                chosen
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'bg-surface-strong hover:bg-card',
              )}
            >
              {optionLabel(option.option_labels, member)}
            </button>
          {/each}
        </div>
      </div>
    {/each}

    {#each options.steps as option (option.uid)}
      {@render stepper(
        option.label,
        memberText(option),
        stepMember(option, -1),
        stepMember(option, 1),
        (value) => send(option, value),
        'programme-option-step',
      )}
    {/each}

    {#if options.toggles.length > 0}
      <div class="flex flex-col gap-2">
        <span class="text-lg font-semibold tracking-tight">{controlText('controls.options')}</span>
        <div class="flex flex-wrap gap-2">
          {#each options.toggles as option (option.uid)}
            {@const on = option.value === 'true'}
            <button
              type="button"
              data-testid="programme-option-toggle"
              data-key={option.feature_key}
              aria-pressed={on}
              disabled={gate.busy}
              onclick={() =>
                send(
                  option,
                  on ? 'false' : 'true',
                  on ? controlText('controls.off') : controlText('controls.on'),
                )}
              class={cn(
                CHIP,
                on
                  ? 'border-primary bg-primary/15 text-primary'
                  : 'bg-surface-strong hover:bg-card',
              )}
            >
              {option.label}
            </button>
          {/each}
        </div>
      </div>
    {/if}

    {#if options.more.length > 0}
      <div class="flex flex-col gap-3">
        <span class="text-lg font-semibold tracking-tight">{controlText('controls.more')}</span>
        {#each options.more as option (option.uid)}
          {@render stepper(
            option.label,
            memberText(option),
            stepMember(option, -1),
            stepMember(option, 1),
            (value) => send(option, value),
            'programme-option-more',
          )}
        {/each}
      </div>
    {/if}
  </section>
{/if}

{#if time !== null}
  {@const control = time}
  <section class={CARD} data-testid="programme-time" in:enter|global={{ index: index + 2 }}>
    <span class="text-lg font-semibold tracking-tight">{controlText('controls.time')}</span>
    {@render stepper(
      control.kind === 'start'
        ? controlText('controls.startTime')
        : controlText('controls.endTime'),
      timeText(control),
      timeStep(control.entity, -1),
      timeStep(control.entity, 1),
      (value) =>
        send(control.entity, value, timeText({ ...control, entity: { ...control.entity, value } })),
      'programme-time-step',
    )}
  </section>
{/if}

{#if temperatures.length > 0}
  <section class={CARD} data-testid="setpoints" in:enter|global={{ index: index + 2 }}>
    <span class="text-lg font-semibold tracking-tight">{controlText('controls.temperatures')}</span>
    {#each temperatures as setpoint (setpoint.uid)}
      {@render stepper(
        setpoint.label,
        setpoint.value === null ? '—' : `${setpoint.value} ${setpoint.unit ?? ''}`.trim(),
        stepNumber(setpoint, -1),
        stepNumber(setpoint, 1),
        (value) => send(setpoint, value, `${value} ${setpoint.unit ?? ''}`.trim()),
        'setpoint-step',
      )}
    {/each}
  </section>
{/if}

<QuickActions {entities} {slug} {role} {write} index={index + 3} />

{#if confirmFirst}
  <WriteConfirmation {gate} {slug} {role} {write} />
{/if}
