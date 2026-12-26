const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

// Stamp the bundle with the commit it was built from (shown at the bottom of Settings).
// EXPO_PUBLIC_* vars are inlined into the JS bundle, so this never touches the native fingerprint.
function resolveGitCommit() {
  const fromEnv = process.env.GITHUB_SHA || process.env.EAS_BUILD_GIT_COMMIT_HASH;
  if (fromEnv) return fromEnv;
  try {
    return execSync('git rev-parse HEAD', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

process.env.EXPO_PUBLIC_GIT_COMMIT ??= resolveGitCommit();
process.env.EXPO_PUBLIC_BUNDLE_TIME ??= new Date().toISOString();

// The web map (MapLibre) loads its worker from a file of its own. Copy it from the package into public/, which
// web exports and the dev server serve as they are.
const mapWorker = 'maplibre-gl-csp-worker.js';
fs.copyFileSync(
  path.join(path.dirname(require.resolve('maplibre-gl/package.json')), 'dist', mapWorker),
  path.join(__dirname, 'public', mapWorker),
);

const config = getDefaultConfig(__dirname);

// The web version swaps a few native-only libraries for its own versions in src/web/:
// AsyncStorage keeps data in IndexedDB (localStorage holds only about 5 MB), most maps draw a placeholder (Places has its own,
// src/screens/places-screen/components/places-map.web.tsx), and
// notifications are off.
const WEB_MODULES = {
  '@react-native-async-storage/async-storage': 'src/web/web-async-storage.ts',
  'react-native-maps': 'src/web/react-native-maps.tsx',
  'expo-notifications': 'src/web/expo-notifications.ts',
};
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const webModule = platform === 'web' ? WEB_MODULES[moduleName] : undefined;
  if (webModule) return { type: 'sourceFile', filePath: path.resolve(__dirname, webModule) };
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
