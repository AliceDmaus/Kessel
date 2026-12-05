/**
 * The run history's arithmetic and wording: the current month's totals, and how one run reads.
 * Pure over the runs the daemon recorded (`$lib/api-types` `Run`).
 */
import type { Run } from './api-types';
import { locale, t } from './i18n.svelte';
import type { MessageKey } from './i18n/en';
import { durationLabel } from './value';

export interface MonthTotals {
  readonly runs: number;
  readonly kwh: number;
  readonly cost: number;
  /** Whether any run this month had a meter reading; without one there is nothing to sum. */
  readonly measured: boolean;
}

/** The runs that started in `now`'s calendar month, summed. */
export function monthTotals(runs: readonly Run[], now: Date = new Date()): MonthTotals {
  const month = runs.filter((run) => {
    const at = new Date(run.started_ms);
    return at.getFullYear() === now.getFullYear() && at.getMonth() === now.getMonth();
  });
  return {
    runs: month.length,
    kwh: month.reduce((sum, run) => sum + (run.energy_kwh ?? 0), 0),
    cost: month.reduce((sum, run) => sum + (run.cost ?? 0), 0),
    measured: month.some((run) => run.energy_kwh !== null),
  };
}

/** `1,25 kWh` in the viewer's language. */
export function kwhText(kwh: number): string {
  return `${kwh.toLocaleString(locale(), { maximumFractionDigits: 2 })} kWh`;
}

/** `0,34 €`. */
export function costText(cost: number): string {
  return cost.toLocaleString(locale(), { style: 'currency', currency: 'EUR' });
}

/** `Fri 5 Dec, 18:30` in the viewer's language. */
export function whenText(ms: number): string {
  return new Date(ms).toLocaleString(locale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** How long it ran, `1 h 20 min`. */
export function runDuration(run: Run): string {
  return durationLabel(String(Math.max(0, (run.ended_ms - run.started_ms) / 1000))) ?? '—';
}

/** The history card's own words (`runs.*` keys only). */
export function runText(
  key: Extract<MessageKey, `runs.${string}`>,
  params?: Record<string, string | number>,
): string {
  return t(key, params);
}
