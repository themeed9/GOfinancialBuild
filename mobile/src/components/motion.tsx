import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Platform,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { countStart, countValueAt, easeOutCubic, mergeLeaving, springPhysics, SPRINGS, type SpringName } from '@/core/motion';

/** The native driver isn't available on the web; there the JS driver runs the same animation. */
export const NATIVE_DRIVER = Platform.OS !== 'web';

// ─── Reduce Motion ─────────────────────────────────────────────────────────
// One subscription for the whole app, however many components ask.

let reduceNow = false;
let watching = false;
const reduceListeners = new Set<() => void>();
function setReduce(value: boolean) {
  reduceNow = value;
  reduceListeners.forEach((l) => l());
}
function subscribeReduce(listener: () => void) {
  reduceListeners.add(listener);
  if (!watching) {
    watching = true;
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
  }
  return () => {
    reduceListeners.delete(listener);
  };
}

/** True when the user has asked the system to reduce motion. */
export function useReduceMotion(): boolean {
  return useSyncExternalStore(subscribeReduce, () => reduceNow, () => false);
}

// ─── Springs ───────────────────────────────────────────────────────────────

/**
 * A spring from the app's set (see SPRINGS). Starting a new one on the same
 * value picks up the old one's speed, so a tap mid-animation never jumps.
 * `velocity` is in units per second. Set `pixels` for values measured in
 * points, so it counts as finished once within half a point instead of
 * waiting out the last invisible fraction.
 */
export function spring(
  value: Animated.Value,
  toValue: number,
  name: SpringName,
  options: { velocity?: number; useNativeDriver?: boolean; pixels?: boolean } = {},
): Animated.CompositeAnimation {
  const [response, damping] = SPRINGS[name];
  return Animated.spring(value, {
    toValue,
    ...springPhysics(response, damping),
    velocity: options.velocity,
    useNativeDriver: options.useNativeDriver ?? NATIVE_DRIVER,
    restDisplacementThreshold: options.pixels ? 0.5 : 0.001,
    restSpeedThreshold: options.pixels ? 5 : 0.01,
  });
}

// ─── Screen focus and entrance ────────────────────────────────────────────

/** False while another screen covers this one. */
export function useScreenFocused(): boolean {
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}

/**
 * A number that goes up each time the screen is arrived at: on first open,
 * on coming back from another screen, and on returning to the app from the
 * background. `focused` is false while another screen covers this one.
 */
export function useEntrance(): { key: number; focused: boolean } {
  const [key, setKey] = useState(0);
  const [focused, setFocused] = useState(false);
  const focusedRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      setFocused(true);
      setKey((k) => k + 1);
      return () => {
        focusedRef.current = false;
        setFocused(false);
      };
    }, []),
  );

  useEffect(() => {
    let previous = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (focusedRef.current && previous !== 'active' && next === 'active') setKey((k) => k + 1);
      previous = next;
    });
    return () => sub.remove();
  }, []);

  return { key, focused };
}

/**
 * How long after coming back to a screen a change made elsewhere shows up
 * there: long enough for the sheet that made it to get out of the way.
 * Cause before effect: the new row lands, then the total moves.
 */
export const ARRIVE_DELAY_MS = 260;
/** When the total starts moving after a change: as the new row lands. */
export const COUNT_AFTER_CHANGE_MS = ARRIVE_DELAY_MS + 160;

/**
 * Counts up to `target` (whole minor units) each time `entranceKey` changes,
 * or from the old amount to the new one when the amount itself changed.
 * Pauses while the screen is covered, so an expense added on another
 * screen counts from the old total once the user is back, starting as its
 * row lands.
 */
export function useCountUp(target: number, entranceKey: number, focused: boolean, reduce: boolean, durationMs = 800): number {
  const [shown, setShown] = useState(reduce ? target : 0);
  const lastShown = useRef<number | null>(null);

  // Layout effect: the start value is in place before the frame is drawn,
  // so the full amount never flashes before the count begins.
  useLayoutEffect(() => {
    if (!focused) return;
    const changed = lastShown.current !== null && lastShown.current !== target;
    const from = reduce ? target : countStart(lastShown.current, target);
    lastShown.current = target;
    if (reduce || from === target) {
      setShown(target);
      return;
    }
    setShown(from);
    let frame = 0;
    const start = Date.now() + (changed ? COUNT_AFTER_CHANGE_MS : 0);
    const tick = () => {
      const t = (Date.now() - start) / durationMs;
      if (t > 0) setShown(countValueAt(from, target, t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [entranceKey, target, focused, reduce, durationMs]);

  return shown;
}

/** Time between one section starting to move in and the next (3 frames). */
export const EASE_IN_STEP_MS = 50;
const EASE_IN_RISE = 14;

/**
 * Rises a few points and fades in on a spring. `order` staggers siblings; it
 * replays whenever `entranceKey` changes. Children stay tappable while they
 * move in.
 */
export function EaseIn({
  order,
  entranceKey,
  reduce,
  style,
  pointerEvents,
  children,
}: {
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto';
  order: number;
  entranceKey: number;
  reduce: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const [progress] = useState(() => new Animated.Value(reduce ? 1 : 0));

  useLayoutEffect(() => {
    if (reduce) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.sequence([Animated.delay(order * EASE_IN_STEP_MS), spring(progress, 1, 'rowIn')]);
    anim.start();
    return () => anim.stop();
  }, [entranceKey, order, reduce, progress]);

  return (
    <Animated.View
      pointerEvents={pointerEvents}
      style={[
        style,
        {
          // The fade never overshoots; only the rise has a hint of life.
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }),
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [EASE_IN_RISE, 0] }) }],
        },
      ]}>
      {children}
    </Animated.View>
  );
}

// ─── Press feedback ───────────────────────────────────────────────────────

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  /** How far it shrinks while held. */
  scaleTo?: number;
  children?: ReactNode;
};

/**
 * A Pressable that sinks a little under the finger and comes back up when
 * let go, on a quick spring with no bounce. Off with Reduce Motion.
 */
export function PressScale({ style, scaleTo = 0.97, onPressIn, onPressOut, children, ...rest }: PressScaleProps) {
  const reduce = useReduceMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);

  const press = (down: boolean) => {
    setPressed(down);
    if (!reduce) spring(scale, down ? scaleTo : 1, 'press').start();
  };

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e: GestureResponderEvent) => {
        press(true);
        onPressIn?.(e);
      }}
      onPressOut={(e: GestureResponderEvent) => {
        press(false);
        onPressOut?.(e);
      }}
      style={[typeof style === 'function' ? style({ pressed }) : style, { transform: [{ scale }] }]}>
      {children}
    </AnimatedPressable>
  );
}

// ─── Lists that open and close gaps ───────────────────────────────────────

/**
 * The list to draw: the current items plus ones just removed (`leaving`),
 * which stay until `onLeft` is called for them. `isNew` is true for items
 * that arrived after the list was first drawn: only those animate in.
 */
export function useLeavingList<T extends { id: string }>(items: readonly T[]) {
  const [source, setSource] = useState(items);
  const [shown, setShown] = useState(() => items.map((item) => ({ item, leaving: false })));
  const [initialIds] = useState(() => new Set(items.map((t) => t.id)));
  if (items !== source) {
    setSource(items);
    setShown(mergeLeaving(shown, items));
  }
  const onLeft = useCallback((id: string) => setShown((s) => s.filter((e) => !(e.leaving && e.item.id === id))), []);
  const isNew = useCallback((id: string) => !initialIds.has(id), [initialIds]);
  return { shown, isNew, onLeft };
}

/**
 * One row of a list with `gap` between rows. A row that arrives opens a gap
 * and settles into it; a row that is removed folds away and the rows below
 * close up. Both wait until the screen is in view (`focused`), so a change
 * made on a sheet above is seen once the sheet has gone.
 */
export function ListItem({
  appear,
  leaving,
  focused,
  reduce,
  gap,
  onLeft,
  children,
}: {
  appear: boolean;
  leaving: boolean;
  focused: boolean;
  reduce: boolean;
  gap: number;
  onLeft(): void;
  children: ReactNode;
}) {
  const [startsHidden] = useState(() => appear && !reduce);
  const [open] = useState(() => new Animated.Value(startsHidden ? 0 : 1));
  const [settled, setSettled] = useState(!startsHidden);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!startsHidden || settled || !focused || height === null) return;
    const anim = Animated.sequence([Animated.delay(ARRIVE_DELAY_MS), spring(open, 1, 'move', { useNativeDriver: false })]);
    anim.start(({ finished }) => finished && setSettled(true));
    return () => anim.stop();
  }, [startsHidden, settled, focused, height, open]);

  useEffect(() => {
    if (!leaving || !focused) return;
    if (reduce || height === null) {
      onLeft();
      return;
    }
    const anim = Animated.sequence([Animated.delay(ARRIVE_DELAY_MS), spring(open, 0, 'sheetClose', { useNativeDriver: false })]);
    anim.start(({ finished }) => finished && onLeft());
    return () => anim.stop();
  }, [leaving, focused, reduce, height, open, onLeft]);

  const animating = !settled || leaving;
  return (
    <Animated.View
      pointerEvents={leaving ? 'none' : 'auto'}
      importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}
      accessibilityElementsHidden={leaving}
      style={
        animating
          ? {
              overflow: 'hidden',
              height: height === null ? 0 : open.interpolate({ inputRange: [0, 1], outputRange: [0, height], extrapolateLeft: 'clamp' }),
              // Takes back the gap below a closed row, so nothing jumps.
              marginBottom: open.interpolate({ inputRange: [0, 1], outputRange: [-gap, 0], extrapolate: 'clamp' }),
            }
          : undefined
      }>
      <Animated.View
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        style={
          animating
            ? {
                opacity: open.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.6, 1], extrapolate: 'clamp' }),
                transform: [{ scale: open.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
              }
            : undefined
        }>
        {children}
      </Animated.View>
    </Animated.View>
  );
}

// ─── Charts that draw themselves ──────────────────────────────────────────

/**
 * 0 → 1 over `durationMs` (fast start, gentle stop), restarting whenever
 * `key` changes. For drawings nobody interrupts, such as a chart sweeping
 * in. Straight to 1 with Reduce Motion.
 */
export function useDrawProgress(key: string | number, reduce: boolean, durationMs = 700, delayMs = 0): number {
  const [progress, setProgress] = useState(reduce ? 1 : 0);
  // Back to the start in the same render the key changes, so the finished
  // drawing never flashes before it sweeps in again.
  const [drawnFor, setDrawnFor] = useState(key);
  if (drawnFor !== key) {
    setDrawnFor(key);
    setProgress(reduce ? 1 : 0);
  }
  useLayoutEffect(() => {
    if (reduce) return;
    let frame = 0;
    const start = Date.now() + delayMs;
    const tick = () => {
      const t = (Date.now() - start) / durationMs;
      setProgress(easeOutCubic(t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [key, reduce, durationMs, delayMs]);
  return reduce ? 1 : progress;
}
