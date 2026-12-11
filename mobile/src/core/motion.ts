/**
 * Pure helpers for the dashboard's entrance motion (no React, no timers),
 * so the rules can be unit-tested.
 */

/** Fast start, gentle stop. `t` is clamped to 0…1. */
export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
}

/**
 * Where the "spent today" count starts.
 * - The amount changed since it was last shown (an expense was added,
 *   edited or deleted): count from the old amount to the new one.
 * - Otherwise (opening the app, coming back from another screen): count
 *   up from zero.
 */
export function countStart(lastShown: number | null, target: number): number {
  if (lastShown === null || lastShown === target) return 0;
  return lastShown;
}

/** The whole minor-unit amount to show at progress `t` (0…1) of a count. */
export function countValueAt(from: number, to: number, t: number): number {
  if (t >= 1) return to;
  return Math.round(from + (to - from) * easeOutCubic(t));
}
