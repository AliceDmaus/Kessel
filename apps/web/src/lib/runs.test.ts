import { describe, expect, it } from 'vitest';
import type { Run } from './api-types';
import { monthTotals, runDuration } from './runs';

function run(started: Date, kwh: number | null, cost: number | null): Run {
  return {
    started_ms: started.getTime(),
    ended_ms: started.getTime() + 80 * 60_000,
    program: null,
    finished: true,
    energy_kwh: kwh,
    cost,
    detergent_ml: null,
    softener_ml: null,
  };
}

describe('monthTotals', () => {
  it('sums this month only', () => {
    const now = new Date(2026, 11, 20);
    const totals = monthTotals(
      [
        run(new Date(2026, 11, 2), 1.25, 0.34),
        run(new Date(2026, 11, 10), 0.75, 0.21),
        run(new Date(2026, 10, 28), 9, 9),
      ],
      now,
    );
    expect(totals.runs).toBe(2);
    expect(totals.kwh).toBeCloseTo(2);
    expect(totals.cost).toBeCloseTo(0.55);
    expect(totals.measured).toBe(true);
  });

  it('knows when nothing was measured', () => {
    expect(
      monthTotals([run(new Date(2026, 11, 2), null, null)], new Date(2026, 11, 3)).measured,
    ).toBe(false);
  });
});

describe('runDuration', () => {
  it('reads like the programme card', () => {
    expect(runDuration(run(new Date(2026, 0, 1), null, null))).toBe('1 h 20 min');
  });
});
