import { describe, expect, it } from 'vitest';

import { countStart, countValueAt, easeOutCubic } from '../core/motion';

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
