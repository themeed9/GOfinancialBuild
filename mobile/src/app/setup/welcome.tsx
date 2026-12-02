import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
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
    image: require('../../../assets/images/onboarding-1.jpg'),
  },
  {
    title: 'See where your money goes',
    body: 'Daily totals, clear history, and simple insights. Know your habits without the headache.',
    image: require('../../../assets/images/onboarding-2.jpg'),
  },
  {
    title: 'Your money, your rules',
    body: 'Any currency. Works offline, stays private. This is your money, your way.',
    image: require('../../../assets/images/onboarding-3.jpg'),
  },
];

// The slides sit on photos in both light and dark mode, so their text is
// always white on a dark scrim rather than following the theme.
const PHOTO_TEXT = 'hsl(0, 0%, 100%)';
const PHOTO_TEXT_SOFT = 'hsla(0, 0%, 100%, 0.85)';
const PHOTO_SCRIM = 'linear-gradient(180deg, hsla(0, 0%, 0%, 0) 35%, hsla(0, 0%, 0%, 0.55) 60%, hsla(0, 0%, 0%, 0.85) 100%)';
const DOT_IDLE = 'hsla(0, 0%, 100%, 0.6)';

/**
 * First run (V2 design): three swipeable slides, then the username step.
 * "Get Started" is on every slide so nobody has to swipe through them all.
 */
export default function WelcomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.inverseSurface }]}>
      <StatusBar style="light" />
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        onScroll={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        scrollEventThrottle={64}>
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
      </ScrollView>

      <View pointerEvents="box-none" style={[styles.footer, { paddingBottom: insets.bottom + theme.spacing.xl, gap: theme.spacing.xl }]}>
        <View style={styles.dots} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {SLIDES.map((s, i) => (
            <View
              key={s.title}
              style={[styles.dot, i === index ? { width: 24, backgroundColor: theme.colors.primary } : { backgroundColor: DOT_IDLE }]}
            />
          ))}
        </View>
        <Button label="Get Started" onPress={() => router.replace('/setup/username')} style={styles.button} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  slide: { flex: 1, justifyContent: 'flex-end' },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  copy: { alignItems: 'flex-start' },
  title: { fontSize: 34, lineHeight: 40, letterSpacing: -0.5, maxWidth: 320 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  button: { minWidth: 180 },
});
