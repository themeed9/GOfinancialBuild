import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';

import { countStart, countValueAt } from '@/core/motion';

/** The native driver isn't available on the web; there the JS driver runs the same animation. */
export const NATIVE_DRIVER = Platform.OS !== 'web';

/** True when the user has asked the system to reduce motion. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => alive && setReduce(r))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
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
 * Counts up to `target` (whole minor units) each time `entranceKey` changes,
 * or from the old amount to the new one when the amount itself changed.
 * Pauses while the screen is covered, so an expense added on another
 * screen counts from the old total once the user is back.
 */
export function useCountUp(target: number, entranceKey: number, focused: boolean, reduce: boolean, durationMs = 800): number {
  const [shown, setShown] = useState(reduce ? target : 0);
  const lastShown = useRef<number | null>(null);

  // Layout effect: the start value is in place before the frame is drawn,
  // so the full amount never flashes before the count begins.
  useLayoutEffect(() => {
    if (!focused) return;
    const from = reduce ? target : countStart(lastShown.current, target);
    lastShown.current = target;
    if (reduce || from === target) {
      setShown(target);
      return;
    }
    setShown(from);
    let frame = 0;
    const start = Date.now();
    const tick = () => {
      const t = (Date.now() - start) / durationMs;
      setShown(countValueAt(from, target, t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [entranceKey, target, focused, reduce, durationMs]);

  return shown;
}

export const EASE_IN_STEP_MS = 70;
const EASE_IN_DURATION_MS = 420;
const EASE_IN_RISE = 16;

/**
 * Rises a few points and fades in, slowing as it settles. `order` staggers
 * siblings; it replays whenever `entranceKey` changes. Children stay
 * tappable while they move in.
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
    const anim = Animated.timing(progress, {
      toValue: 1,
      delay: order * EASE_IN_STEP_MS,
      duration: EASE_IN_DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    });
    anim.start();
    return () => anim.stop();
  }, [entranceKey, order, reduce, progress]);

  return (
    <Animated.View
      pointerEvents={pointerEvents}
      style={[
        style,
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [EASE_IN_RISE, 0] }) }],
        },
      ]}>
      {children}
    </Animated.View>
  );
}
