import type { ExpoConfig } from 'expo/config';

// free: the iPhone version for a free Apple account (pnpm iphone, docs/ios-build.md). Otherwise the same as preview.
const VARIANTS = ['development', 'preview', 'production', 'free'] as const;
type Variant = (typeof VARIANTS)[number];

const rawVariant = process.env.APP_VARIANT;
if (rawVariant != null && !VARIANTS.includes(rawVariant as Variant)) {
  throw new Error(`Unknown APP_VARIANT: ${rawVariant}`);
}
const variant: Variant = (rawVariant as Variant) || 'development';

const isDev = variant === 'development';
const isFree = variant === 'free';
const isPreview = variant === 'preview' || isFree;
const bundleSuffix = isDev ? '.dev' : isPreview ? '.preview' : '';
const baseId = 'com.dleanjeans.recupero';
const bundleId = `${baseId}${bundleSuffix}`;
// Preview gets its own URL scheme so a link (e.g. the OTA ntfy notification) opens it, not the dev build.
const appScheme = isPreview ? 'exp+recupero-preview' : 'exp+recupero';

// App Store Connect takes each build number once, so a TestFlight build is numbered by its UTC time.
function getIosBuildNumber(): string {
  const [day, time] = new Date().toISOString().slice(0, 16).replace(/[-:]/g, '').split('T');
  return `${day}.${Number(time)}`;
}

const plugins: NonNullable<ExpoConfig['plugins']> = [
  './plugins/with-loading-splash',
  'expo-font',
  'expo-splash-screen',
  'expo-sharing',
  '@react-native-community/datetimepicker',
  [
    'expo-location',
    {
      locationWhenInUsePermission: 'Recupero uses your location to place pins for saved places.',
      locationAlwaysAndWhenInUsePermission:
        'Recupero uses your location in the background to send place reminders when you arrive at or leave a saved place.',
      isAndroidBackgroundLocationEnabled: true,
      // Without it iOS refuses place reminders and Sunlight's tracking, even when you allow location Always.
      isIosBackgroundLocationEnabled: true,
      // Sunlight's precise tracking follows your position every second from a foreground service.
      isAndroidForegroundServiceEnabled: true,
    },
  ],
  'expo-notifications',
  // Picking a person's phone number (Social). Android only asks to read them: WRITE_CONTACTS is blocked below.
  ['expo-contacts', { contactsPermission: 'Recupero reads the contact you pick to fill in their phone number.' }],
  // Google Maps SDK key (Android). Set GOOGLE_MAPS_API_KEY in .env or as an EAS environment variable.
  ['react-native-maps', { androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY }],
];

// Google Health (Fitbit) sign-in: an iOS-type OAuth client id from Google Cloud (works on Android with PKCE,
// no client secret). Its reversed id is registered as a URL scheme so the sign-in redirect returns to the app.
// The id isn't a secret (every published app carries it), so it's here and `pnpm iphone` needs no Expo login.
const googleHealthClientId =
  process.env.GOOGLE_HEALTH_CLIENT_ID || '988014737035-6dgo9hh702po51b2vjsj7srv0lmlcfdg.apps.googleusercontent.com';
const googleHealthSuffix = '.apps.googleusercontent.com';
const googleHealthScheme = googleHealthClientId.endsWith(googleHealthSuffix)
  ? `com.googleusercontent.apps.${googleHealthClientId.slice(0, -googleHealthSuffix.length)}`
  : undefined;
if (!googleHealthScheme) {
  console.warn('GOOGLE_HEALTH_CLIENT_ID is not a Google client id: Settings > Google Health will be unavailable.');
}

if (!process.env.GOOGLE_MAPS_API_KEY) {
  console.warn('GOOGLE_MAPS_API_KEY is not set: the location cue map will render blank on Android.');
}

// Every variant needs the bigger Gradle heap/Metaspace and no daemon: without it, release builds
// run out of Metaspace in the Kotlin/KSP tasks and the leftover daemon keeps `eas build --local` hanging.
plugins.push('./plugins/withJVMMemory');

if (isDev) {
  plugins.push(['expo-dev-client', { launchMode: 'most-recent' }]);
}

if (isFree) {
  // Expo runs the last plugin first, so what takes push out goes before expo-notifications, which adds it.
  plugins.unshift('./plugins/withoutPush');
  plugins.push('./plugins/withXcode27');
}

const config: ExpoConfig = {
  name: isDev ? 'Recupero Dev' : 'Recupero',
  slug: 'recupero',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  scheme: appScheme,
  ios: {
    supportsTablet: true,
    // Apple ties an ID to the account that used it first, so the free version never takes one the paid builds need.
    bundleIdentifier: isFree ? `${baseId}.free` : bundleId,
    ...(process.env.EAS_BUILD_PROFILE === 'testflight' ? { buildNumber: getIosBuildNumber() } : {}),
  },
  android: {
    adaptiveIcon: {
      // "Sprout Spectrum" icon (design-review/25, concept 18): sprout inside a 3/4 ring blending pink -> red -> amber -> green.
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#121212',
      // Android 13+ themed icons.
      monochromeImage: './assets/monochrome-icon.png',
    },
    package: bundleId,
    blockedPermissions: ['android.permission.WRITE_CONTACTS'],
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: appScheme }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
      // Google Health sign-in redirect.
      ...(googleHealthScheme
        ? [{ action: 'VIEW', data: [{ scheme: googleHealthScheme }], category: ['BROWSABLE', 'DEFAULT'] }]
        : []),
      // A picture shared from another app, to use as someone's picture.
      { action: 'SEND', data: [{ mimeType: 'image/*' }], category: ['DEFAULT'] },
      // Dev build only: receive JSON backups from prod/preview ("Send to dev") or the share sheet.
      ...(isDev
        ? [
            { action: 'VIEW', data: [{ scheme: 'content', mimeType: 'application/json' }], category: ['DEFAULT'] },
            { action: 'SEND', data: [{ mimeType: 'application/json' }], category: ['DEFAULT'] },
          ]
        : []),
    ],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  updates: {
    url: 'https://u.expo.dev/8a864518-09f4-4aac-b87c-44f7cfe5ae0c',
    // EAS sets a build's update channel; the free version isn't built there.
    ...(isFree ? { requestHeaders: { 'expo-channel-name': 'preview' } } : {}),
  },
  // Fixed so OTAs reach every installed APK and iPhone (DJ, 2026-11-15). Bump only when an OTA must NOT reach old builds.
  runtimeVersion: '1',
  extra: {
    googleHealthClientId,
    eas: {
      projectId: '8a864518-09f4-4aac-b87c-44f7cfe5ae0c',
    },
  },
  plugins,
  owner: 'dleanjeans',
};

export default config;
