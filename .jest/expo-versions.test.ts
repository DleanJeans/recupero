import { existsSync } from 'node:fs';
import bundled from 'expo/bundledNativeModules.json';
import { dependencies } from '../package.json';

// iOS links some Expo libraries as prebuilt binaries against the installed Expo core. One newer than the SDK ships with can
// need a function the core doesn't have, and then the app closes before any of its code runs.
// Add packages with `pnpm exec expo install`, which picks the right version.
it('no prebuilt Expo library is newer than the installed SDK ships with', () => {
  const patch = (range: string) => Number(range.split('.')[2]);
  const newer = Object.entries(dependencies)
    .filter(([name]) => name in bundled && existsSync(`node_modules/${name}/prebuilds`))
    .filter(([name]) => patch(require(`${name}/package.json`).version) > patch(bundled[name as keyof typeof bundled]))
    .map(([name]) => name);
  expect(newer).toEqual([]);
});
