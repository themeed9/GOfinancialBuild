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

/**
 * A spring described the way designers tune it: `response` is roughly how
 * long it takes in seconds, `dampingRatio` 1 stops dead, .85 has a hint of
 * life. Converted to the physics Animated.spring takes (mass 1).
 */
export function springPhysics(response: number, dampingRatio: number): { stiffness: number; damping: number; mass: number } {
  return { stiffness: (2 * Math.PI / response) ** 2, damping: (4 * Math.PI * dampingRatio) / response, mass: 1 };
}

/**
 * The app's springs. Things a person causes use these, so they can be
 * interrupted midway without a jump. Closing is quicker than opening and
 * never bounces; surfaces, fades and text never bounce.
 */
export const SPRINGS = {
  press: [0.22, 1],
  fade: [0.25, 1],
  indicator: [0.3, 0.86],
  sheetOpen: [0.4, 0.9],
  sheetClose: [0.32, 1],
  move: [0.42, 0.86],
  rowIn: [0.42, 0.84],
} as const satisfies Record<string, readonly [number, number]>;

export type SpringName = keyof typeof SPRINGS;

/** The most speed (points per second) a release may carry into a spring. */
export const MAX_RELEASE_SPEED = 900;

/**
 * Whether a sheet dragged down by `dy` points, let go at `vy` points per
 * second, should close. Decided by where it would coast to, not where the
 * finger is, so a short quick flick and a long slow drag both work.
 */
export function shouldCloseSheet(dy: number, vy: number, sheetHeight: number): boolean {
  // About how far a flick at this speed would coast before stopping.
  const landing = dy + Math.max(-MAX_RELEASE_SPEED, Math.min(MAX_RELEASE_SPEED * 3, vy)) * 0.3;
  return landing > Math.min(200, sheetHeight * 0.25);
}

/** Dragging past the end gives way less and less, like stretching rubber. */
export function rubberBand(overshoot: number, limit = 120): number {
  const sign = Math.sign(overshoot);
  const x = Math.abs(overshoot);
  return sign * limit * (1 - 1 / (1 + (x * 0.55) / limit));
}

/**
 * A list as shown on screen: the current items, plus items that were just
 * removed, kept at their old place and marked `leaving` so they can fold
 * away instead of vanishing.
 */
export function mergeLeaving<T extends { id: string }>(shown: readonly { item: T; leaving: boolean }[], next: readonly T[]): { item: T; leaving: boolean }[] {
  const nextIds = new Set(next.map((t) => t.id));
  const result = next.map((item) => ({ item, leaving: false }));
  shown.forEach((entry, i) => {
    if (nextIds.has(entry.item.id)) return;
    // Put it back after the nearest earlier neighbour that is still shown.
    let at = 0;
    for (let j = i - 1; j >= 0; j--) {
      const k = result.findIndex((r) => r.item.id === shown[j].item.id);
      if (k >= 0) {
        at = k + 1;
        break;
      }
    }
    result.splice(at, 0, { item: entry.item, leaving: true });
  });
  return result;
}
