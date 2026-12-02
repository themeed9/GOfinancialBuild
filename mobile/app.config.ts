import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Extends app.json.
 * - EXPO_BASE_URL is set only for the GitHub Pages web preview (served
 *   under /GOfinancialBuild/); phone builds ignore it.
 * - ANDROID_VERSION_CODE is set by the Play Store build so every upload
 *   gets a higher version code, as Google Play requires.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const versionCode = Number(process.env.ANDROID_VERSION_CODE);
  return {
    ...(config as ExpoConfig),
    android: {
      ...config.android,
      ...(Number.isInteger(versionCode) && versionCode > 0 ? { versionCode } : {}),
    },
    experiments: {
      ...config.experiments,
      ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
    },
  };
};
