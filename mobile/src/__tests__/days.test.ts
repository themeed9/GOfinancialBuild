import { describe, expect, it } from 'vitest';

import { occurredAtForDay, recentDays } from '../core/dates';
import { at } from './helpers';

describe('day choices for back-dating', () => {
  const NOW = at(2026, 12, 2, 15); // Wed 2 Dec 2026, 15:00

  it('lists today first, then earlier days', () => {
    expect(recentDays(NOW, 3)).toEqual([at(2026, 12, 2, 0), at(2026, 12, 1, 0), at(2026, 11, 30, 0)]);
  });

  it('uses the current time for today', () => {
    expect(occurredAtForDay(at(2026, 12, 2, 0), NOW)).toBe(NOW);
  });

  it('uses the same clock time on an earlier day', () => {
    expect(occurredAtForDay(at(2026, 11, 28, 0), NOW)).toBe(at(2026, 11, 28, 15));
  });

  it('stays inside the chosen day across a daylight-saving change', () => {
    const t = occurredAtForDay(at(2026, 11, 1, 0), at(2026, 11, 2, 23, ));
    expect(t).toBeGreaterThanOrEqual(at(2026, 11, 1, 0));
    expect(t).toBeLessThan(at(2026, 11, 2, 0));
  });
});
