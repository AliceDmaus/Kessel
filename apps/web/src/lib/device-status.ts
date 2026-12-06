/**
 * What an appliance is doing, in one short line for its card on the home screen: off, on, running
 * with the time left, paused, finished. Read from the same entities the device page shows, so it
 * follows live value updates without anything new on the wire.
 */
import type { EntityDescriptor } from './api-types';
import { t } from './i18n.svelte';
import type { MessageKey } from './i18n/en';
import { memberWord } from './programme';
import { durationLabel } from './value';

/** How the line is coloured: busy, done or needing a hand, plainly on, or off. */
export type StatusTone = 'running' | 'attention' | 'on' | 'off';

export interface ApplianceStatus {
  readonly text: string;
  readonly tone: StatusTone;
}

const OFF = new Set(['Off', 'Standby', 'MainsOff']);

/** Operation states that say more than "on", with their words, tone, and the time they show. */
const OPERATION: Record<
  string,
  { key: MessageKey; tone: StatusTone; timed?: { key: MessageKey; suffix: string } }
> = {
  Run: {
    key: 'status.running',
    tone: 'running',
    timed: { key: 'status.runningLeft', suffix: 'Option.RemainingProgramTime' },
  },
  DelayedStart: {
    key: 'status.delayed',
    tone: 'running',
    timed: { key: 'status.delayedIn', suffix: 'Option.StartInRelative' },
  },
  Pause: { key: 'status.paused', tone: 'attention' },
  Finished: { key: 'status.finished', tone: 'attention' },
  ActionRequired: { key: 'status.actionRequired', tone: 'attention' },
  Error: { key: 'status.error', tone: 'attention' },
  Aborting: { key: 'status.aborting', tone: 'attention' },
};

function valueOf(entities: readonly EntityDescriptor[], suffix: string): string | null {
  return entities.find((entity) => entity.feature_key?.endsWith(suffix) === true)?.value ?? null;
}

/** The appliance's status line, or `null` when it reports neither power nor operation state. */
export function applianceStatus(entities: readonly EntityDescriptor[]): ApplianceStatus | null {
  const operation = OPERATION[memberWord(valueOf(entities, 'Status.OperationState')) ?? ''];
  if (operation !== undefined) {
    const time =
      operation.timed === undefined
        ? null
        : durationLabel(valueOf(entities, operation.timed.suffix));
    const text =
      time === null || operation.timed === undefined
        ? t(operation.key)
        : t(operation.timed.key, { time });
    return { text, tone: operation.tone };
  }
  const power = memberWord(valueOf(entities, 'Setting.PowerState'));
  if (power === null) return null;
  if (power === 'Standby') return { text: t('status.standby'), tone: 'off' };
  return OFF.has(power)
    ? { text: t('status.off'), tone: 'off' }
    : { text: t('status.on'), tone: 'on' };
}
