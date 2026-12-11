import { FontDisplay, type FontResource } from 'expo-font';

/**
 * Web build: small WOFF2 copies of the same Inter weights (Latin, accents
 * and currency symbols; ~36 KB each instead of ~335 KB TTFs), shown with
 * `font-display: swap` so the page never waits for them: text appears in
 * the system font and switches to Inter as soon as it arrives.
 * Phones keep the full TTFs from fonts.ts.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles font files only through require() */
const woff2 = (file: number): FontResource => ({ uri: file, display: FontDisplay.SWAP });

export const FONT_FILES = {
  Inter_400Regular: woff2(require('../../assets/fonts/Inter_400Regular.woff2')),
  Inter_500Medium: woff2(require('../../assets/fonts/Inter_500Medium.woff2')),
  Inter_600SemiBold: woff2(require('../../assets/fonts/Inter_600SemiBold.woff2')),
  Inter_700Bold: woff2(require('../../assets/fonts/Inter_700Bold.woff2')),
};

/** On the web, the first screen does not wait for fonts (see above). */
export const WAIT_FOR_FONTS = false;

type Weight = '400' | '500' | '600' | '700';

const FAMILY: Record<Weight, keyof typeof FONT_FILES> = {
  '400': 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
};

export function fontForWeight(weight: string): string {
  return FAMILY[(weight as Weight) in FAMILY ? (weight as Weight) : '400'];
}
