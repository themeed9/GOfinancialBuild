import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
  type ScrollViewInstance,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme';

interface Slide {
  title: string;
  body: string;
  image: ImageSourcePropType;
}

const SLIDES: Slide[] = [
  {
    title: 'Log expenses in seconds',
    body: 'Open, add, done. Track every spend before you even think about it.',
    image: require('../../../assets/images/onboarding-1.webp'),
  },
  {
    title: 'See where your money goes',
    body: 'Daily totals, clear history, and simple insights. Know your habits without the headache.',
    image: require('../../../assets/images/onboarding-2.webp'),
  },
  {
    title: 'Your money, your rules',
    body: 'Any currency. Works offline, stays private. This is your money, your way.',
    image: require('../../../assets/images/onboarding-3.webp'),
  },
];

// The slides sit on photos in both light and dark mode, so their text is
// always white on a dark scrim rather than following the theme.
const PHOTO_TEXT = 'hsl(0, 0%, 100%)';
const PHOTO_TEXT_SOFT = 'hsla(0, 0%, 100%, 0.85)';
const PHOTO_SCRIM = 'linear-gradient(180deg, hsla(0, 0%, 0%, 0) 35%, hsla(0, 0%, 0%, 0.55) 60%, hsla(0, 0%, 0%, 0.85) 100%)';
const DOT_IDLE = 'hsla(0, 0%, 100%, 0.6)';

/** How long each slide shows before moving on by itself. */
const AUTO_ADVANCE_MS = 4000;

/**
 * First run (V2 design): three slides that move from the first to the third
 * by themselves, and can be swiped back and forth or picked with the dots.
 * "Get Started" is on every slide so nobody has to wait for them all.
 * Auto-advance stops once the user swipes, and is off when Reduce Motion or
 * a screen reader is on, so nobody is rushed.
 */
export default function WelcomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const [userInControl, setUserInControl] = useState(false);
  const [autoAllowed, setAutoAllowed] = useState(false);
  // Scroll position in pixels; the dots follow it as the finger moves.
  const [scrollX] = useState(() => new Animated.Value(0));
  const last = SLIDES.length - 1;

  useEffect(() => {
    let alive = true;
    // The web can't detect screen readers (react-native-web always answers yes).
    const screenReader = Platform.OS === 'web' ? Promise.resolve(false) : AccessibilityInfo.isScreenReaderEnabled();
    Promise.all([AccessibilityInfo.isReduceMotionEnabled(), screenReader])
      .then(([reduceMotion, screenReader]) => alive && setAutoAllowed(!reduceMotion && !screenReader))
      .catch(() => alive && setAutoAllowed(true));
    return () => {
      alive = false;
    };
  }, []);

  const goTo = (i: number) => {
    const target = Math.max(0, Math.min(last, i));
    scroller.current?.scrollTo({ x: target * width, animated: true });
    setIndex(target);
  };

  // 1 → 2 → 3, then stay on the last slide.
  useEffect(() => {
    if (!autoAllowed || userInControl || index >= last) return;
    const timer = setTimeout(() => goTo(index + 1), AUTO_ADVANCE_MS);
    return () => clearTimeout(timer);
    // goTo only depends on width and last, both covered here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoAllowed, userInControl, index, width]);

  const onScrolled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index && i >= 0 && i <= last) setIndex(i);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.inverseSurface }]}>
      <StatusBar style="light" />
      <Animated.ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        style={styles.root}
        contentContainerStyle={styles.track}
        onScrollBeginDrag={() => setUserInControl(true)}
        onTouchStart={() => setUserInControl(true)}
        onMomentumScrollEnd={onScrolled}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: false, listener: onScrolled })}
        scrollEventThrottle={16}>
        {SLIDES.map((slide, i) => (
          <View
            key={slide.title}
            style={[styles.slide, { width }]}
            accessible
            accessibilityLabel={`${slide.title}. ${slide.body}. Slide ${i + 1} of ${SLIDES.length}.`}>
            <Image source={slide.image} style={styles.photo} resizeMode="cover" accessibilityIgnoresInvertColors />
            <View style={[styles.photo, { backgroundImage: PHOTO_SCRIM }]} />
            <View style={[styles.copy, { paddingHorizontal: theme.spacing.lg, paddingBottom: insets.bottom + 168, gap: theme.spacing.sm }]}>
              <AppText maxFontSizeMultiplier={1.6} style={[styles.title, { fontFamily: theme.font('700'), color: PHOTO_TEXT }]}>
                {slide.title}
              </AppText>
              <AppText variant="bodyLarge" maxFontSizeMultiplier={1.8} style={{ color: PHOTO_TEXT_SOFT, maxWidth: 300 }}>
                {slide.body}
              </AppText>
            </View>
          </View>
        ))}
      </Animated.ScrollView>

      <View pointerEvents="box-none" style={[styles.footer, { paddingBottom: insets.bottom + theme.spacing.xl, gap: theme.spacing.md }]}>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <Pressable
              key={s.title}
              onPress={() => {
                setUserInControl(true);
                goTo(i);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Show slide ${i + 1} of ${SLIDES.length}`}
              accessibilityState={{ selected: i === index }}
              hitSlop={8}
              style={styles.dotTarget}>
              <Animated.View
                style={[
                  styles.dot,
                  {
                    // Grows and colours in as its slide comes into view, part way during a swipe.
                    width: scrollX.interpolate({ inputRange: [(i - 1) * width, i * width, (i + 1) * width], outputRange: [8, 24, 8], extrapolate: 'clamp' }),
                    backgroundColor: scrollX.interpolate({
                      inputRange: [(i - 1) * width, i * width, (i + 1) * width],
                      outputRange: [DOT_IDLE, theme.colors.primary, DOT_IDLE],
                      extrapolate: 'clamp',
                    }),
                  },
                ]}
              />
            </Pressable>
          ))}
        </View>
        <Button label="Get Started" onPress={() => router.replace('/setup/username')} style={styles.button} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  track: { flexGrow: 1 },
  slide: { height: '100%', justifyContent: 'flex-end' },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  copy: { alignItems: 'flex-start' },
  title: { fontSize: 34, lineHeight: 40, letterSpacing: -0.5, maxWidth: 320 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  dots: { flexDirection: 'row' },
  dotTarget: { minWidth: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  button: { minWidth: 180 },
});
