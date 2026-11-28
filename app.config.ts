import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Expo app configuration (audit decision A21).
 *
 * - Only EXPO_PUBLIC_ENV and EXPO_PUBLIC_API_URL configure the app, and both end up in the bundle,
 *   so they are never secrets. Signing credentials live in EAS, never in this repo.
 * - No production API URL is configured anywhere in this repository. Staging/production URLs are
 *   supplied per EAS profile through EAS environment variables.
 * - Application identifiers below are PROVISIONAL placeholders (distribution decision A20 is
 *   deferred to before release R1). Change them before the first store/TestFlight upload.
 */

type AppEnv = 'development' | 'staging' | 'production';

const resolveEnv = (): AppEnv => {
  const raw = process.env.EXPO_PUBLIC_ENV;
  return raw === 'staging' || raw === 'production' ? raw : 'development';
};

const BASE_ID = 'com.example.dsamobile';

export default ({ config }: ConfigContext): ExpoConfig => {
  const env = resolveEnv();
  const suffix = env === 'production' ? '' : `.${env === 'staging' ? 'staging' : 'dev'}`;
  const nameSuffix = env === 'production' ? '' : env === 'staging' ? ' (Staging)' : ' (Dev)';

  return {
    ...config,
    name: `DSA${nameSuffix}`,
    // Must equal the slug of the Expo (EAS) project named in extra.eas.projectId below.
    slug: 'dsa-app',
    // Android and iOS only. Expo defaults to ['ios', 'android', 'web'] when this is omitted, which
    // makes `expo start` serve a web bundle that needs `react-native-web` (not installed, because
    // Expo Web is not an approved target: audit docs 09/10/13/14). Excluding 'web' here disables the
    // web target in the dev server instead of adding an unused dependency.
    platforms: ['ios', 'android'],
    version: '0.1.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    scheme: 'dsa',
    // Links this repo to its Expo (EAS) project for cloud builds. Not a secret.
    extra: { ...config.extra, eas: { projectId: '17a823b6-6ca8-4304-95c2-b3d0b0ae870c' } },
    userInterfaceStyle: 'light', // dark mode deferred (roadmap §7.2)
    ios: {
      supportsTablet: false,
      bundleIdentifier: `${BASE_ID}${suffix}`,
    },
    android: {
      package: `${BASE_ID}${suffix}`,
      adaptiveIcon: {
        backgroundColor: '#F5F5F5',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      'expo-sharing',
      [
        'expo-build-properties',
        {
          // Cleartext HTTP is allowed ONLY in development builds so a local backend can be reached.
          // Staging and production builds keep the platform default (cleartext blocked).
          android: { usesCleartextTraffic: env === 'development' },
        },
      ],
    ],
  };
};
