import { describe, expect, it } from 'vitest';

import { countStart, countValueAt, easeOutCubic, mergeLeaving, rubberBand, shouldCloseSheet, springPhysics, SPRINGS } from '../core/motion';

describe('easeOutCubic', () => {
  it('starts at 0, ends at 1 and is past halfway at the midpoint', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
  it('clamps out-of-range progress', () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(2)).toBe(1);
  });
});

describe('countStart', () => {
  it('counts from zero on first show', () => {
    expect(countStart(null, 600005)).toBe(0);
  });
  it('counts from zero when coming back to an unchanged total', () => {
    expect(countStart(600005, 600005)).toBe(0);
  });
  it('counts from the old total after an expense is added', () => {
    expect(countStart(450000, 600000)).toBe(450000);
  });
  it('counts down from the old total after an expense is deleted', () => {
    expect(countStart(600000, 450000)).toBe(600000);
  });
});

describe('countValueAt', () => {
  it('lands exactly on the target', () => {
    expect(countValueAt(0, 600005, 1)).toBe(600005);
    expect(countValueAt(0, 600005, 1.2)).toBe(600005);
  });
  it('starts at the start value and stays a whole number', () => {
    expect(countValueAt(450000, 600000, 0)).toBe(450000);
    expect(Number.isInteger(countValueAt(0, 600005, 0.37))).toBe(true);
  });
  it('never overshoots in either direction', () => {
    for (let t = 0; t <= 1; t += 0.05) {
      const up = countValueAt(100, 900, t);
      const down = countValueAt(900, 100, t);
      expect(up).toBeGreaterThanOrEqual(100);
      expect(up).toBeLessThanOrEqual(900);
      expect(down).toBeGreaterThanOrEqual(100);
      expect(down).toBeLessThanOrEqual(900);
    }
  });
});

describe('springPhysics', () => {
  it('matches the reference values for response .4, damping .85', () => {
    const p = springPhysics(0.4, 0.85);
    expect(p.stiffness).toBeCloseTo(246.7, 1);
    expect(p.damping).toBeCloseTo(26.7, 1);
    expect(p.mass).toBe(1);
  });
  it('gives critical damping for a ratio of 1', () => {
    const p = springPhysics(0.3, 1);
    expect(p.damping).toBeCloseTo(2 * Math.sqrt(p.stiffness * p.mass), 6);
  });
  it('keeps closing quicker than opening and without bounce', () => {
    expect(SPRINGS.sheetClose[0]).toBeLessThan(SPRINGS.sheetOpen[0]);
    expect(SPRINGS.sheetClose[1]).toBe(1);
  });
});

describe('shouldCloseSheet', () => {
  it('closes after a long slow drag', () => {
    expect(shouldCloseSheet(300, 0, 800)).toBe(true);
  });
  it('closes after a short quick flick', () => {
    expect(shouldCloseSheet(40, 1500, 800)).toBe(true);
  });
  it('stays open for a small drag that stopped', () => {
    expect(shouldCloseSheet(80, 0, 800)).toBe(false);
  });
  it('stays open when flicked back up', () => {
    expect(shouldCloseSheet(260, -2000, 800)).toBe(false);
  });
});

describe('rubberBand', () => {
  it('gives way less than the finger moves and never passes the limit', () => {
    expect(rubberBand(0)).toBe(0);
    expect(Math.abs(rubberBand(-50))).toBeLessThan(50);
    expect(rubberBand(-50)).toBeLessThan(0);
    expect(Math.abs(rubberBand(-10000))).toBeLessThan(120);
  });
});

describe('mergeLeaving', () => {
  const a = { id: 'a' };
  const b = { id: 'b' };
  const c = { id: 'c' };
  const d = { id: 'd' };
  const shown = (...xs: { id: string }[]) => xs.map((item) => ({ item, leaving: false }));

  it('keeps a removed item at its old place, marked leaving', () => {
    expect(mergeLeaving(shown(a, b, c), [a, c])).toEqual([
      { item: a, leaving: false },
      { item: b, leaving: true },
      { item: c, leaving: false },
    ]);
  });
  it('keeps a removed first item first', () => {
    expect(mergeLeaving(shown(a, b), [b]).map((e) => [e.item.id, e.leaving])).toEqual([
      ['a', true],
      ['b', false],
    ]);
  });
  it('places new items where the list has them', () => {
    expect(mergeLeaving(shown(a, b), [d, a, b]).map((e) => e.item.id)).toEqual(['d', 'a', 'b']);
  });
  it('handles an add and a removal together', () => {
    expect(mergeLeaving(shown(a, b, c), [d, a, c]).map((e) => `${e.item.id}${e.leaving ? '-' : ''}`)).toEqual(['d', 'a', 'b-', 'c']);
  });
  it('brings back an item that was leaving', () => {
    const leaving = [{ item: a, leaving: true }, { item: b, leaving: false }];
    expect(mergeLeaving(leaving, [a, b]).every((e) => !e.leaving)).toBe(true);
  });
});
