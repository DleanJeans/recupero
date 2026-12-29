import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi } from 'vitest';

const root = join(__dirname, '..');
const read = (file: string) => readFileSync(join(root, file), 'utf8');
const eas = JSON.parse(read('eas.json'));
const CLIENT_ID = '1-a.apps.googleusercontent.com';

/** app.config.ts as Expo reads it for a variant */
async function configFor(APP_VARIANT: string, env: Record<string, string> = {}) {
  const all = {
    GOOGLE_HEALTH_CLIENT_ID: CLIENT_ID,
    GOOGLE_MAPS_API_KEY: 'key',
    EAS_BUILD_PROFILE: '',
    ...env,
    APP_VARIANT,
  };
  for (const [key, value] of Object.entries(all)) vi.stubEnv(key, value);
  vi.resetModules();
  return (await import('../app.config')).default;
}

afterEach(() => vi.unstubAllEnvs());

describe('iPhone version for a free Apple account', () => {
  it('has its own bundle ID, so the others stay free for the paid builds', async () => {
    expect((await configFor('free')).ios?.bundleIdentifier).toBe('com.dleanjeans.recupero.free');
    expect((await configFor('preview')).ios?.bundleIdentifier).toBe('com.dleanjeans.recupero.preview');
    expect((await configFor('production')).ios?.bundleIdentifier).toBe('com.dleanjeans.recupero');
  });

  it('leaves push out, and opens when built with Xcode 27, in this version only', async () => {
    const own = ['./plugins/withoutPush', './plugins/withXcode27'];
    expect((await configFor('free')).plugins).toEqual(expect.arrayContaining(own));
    for (const variant of ['preview', 'production', 'development']) {
      const { plugins = [] } = await configFor(variant);
      expect(plugins.filter(plugin => own.includes(plugin as string))).toEqual([]);
    }
  });

  it('ends up without push and with location in the background, once every plugin has run', () => {
    const cli = join(root, 'node_modules/expo/bin/cli');
    const json = execFileSync(process.execPath, [cli, 'config', '--type', 'introspect', '--json'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, APP_VARIANT: 'free', CI: '1' },
    });
    const { ios } = JSON.parse(json);
    // A free Apple account can't sign it
    expect(ios.entitlements).not.toHaveProperty('aps-environment');
    expect(ios.infoPlist.UIBackgroundModes).toContain('location');
    expect(ios.infoPlist).toHaveProperty('UIApplicationSceneManifest');
  }, 60_000);

  it('asks for the preview channel by itself, and keeps the rest the same as the preview APK', async () => {
    const [preview, free] = [await configFor('preview'), await configFor('free')];
    expect(free.updates).toEqual({ ...preview.updates, requestHeaders: { 'expo-channel-name': 'preview' } });
    for (const key of ['name', 'scheme', 'runtimeVersion', 'android', 'extra'] as const) {
      expect(free[key]).toEqual(preview[key]);
    }
    expect(preview.updates?.requestHeaders).toBeUndefined();
  });
});

describe('Google sign-in', () => {
  it("has its client id without Expo's variables, so pnpm iphone needs no login", async () => {
    const { extra } = await configFor('free', { GOOGLE_HEALTH_CLIENT_ID: '' });
    expect(extra?.googleHealthClientId).toMatch(/^\d+-\w+\.apps\.googleusercontent\.com$/);
  });
});

describe('iPhone build profiles', () => {
  it('has one for registered iPhones and one for TestFlight, both on the preview channel', () => {
    expect(eas.build.preview.ios.distribution).toBe('internal');
    expect(eas.build.preview.channel).toBe('preview');
    // Not set for both platforms: the preview APK keeps its own
    expect(eas.build.preview.distribution).toBeUndefined();
    expect(eas.build.testflight).toEqual({
      extends: 'preview',
      ios: { distribution: 'store' },
      env: { APP_VARIANT: 'production' },
    });
  });

  it('checks the version that pnpm iphone installs in the simulator', () => {
    expect(eas.build['ios-simulator']).toMatchObject({ ios: { simulator: true }, env: { APP_VARIANT: 'free' } });
  });

  it('numbers only TestFlight builds, by time', async () => {
    expect((await configFor('production')).ios?.buildNumber).toBeUndefined();
    const testflight = await configFor('production', { EAS_BUILD_PROFILE: 'testflight' });
    expect(testflight.ios?.buildNumber).toMatch(/^\d{8}\.\d{1,4}$/);
  });
});

describe('updates over the air on iPhone', () => {
  it('are published on pushes to main for the variant that pnpm iphone installs', () => {
    const job = read('.github/workflows/eas.yml')
      .split(/^ {2}(?=[\w-]+:$)/m)
      .find(part => part.startsWith('ios-ota:'));
    expect(job).toMatch(/if: .*refs\/heads\/main/);
    expect(job).toMatch(/APP_VARIANT: free[\s\S]*eas update --platform ios --branch preview/);
    expect(read('scripts/iphone.sh')).toContain('export APP_VARIANT=free');
    expect(read('scripts/ota.sh')).toContain('APP_VARIANT=free eas update --platform ios --branch preview');
  });
});

describe('modules with only Android code', () => {
  const modules = ['app-usage', 'dev-handoff', 'sunlight-notification', 'timer-notification'];

  it('are looked up in a way that gives null on iPhone instead of an error', () => {
    for (const name of modules) {
      expect(JSON.parse(read(`modules/${name}/expo-module.config.json`)).platforms).toEqual(['android']);
      expect(read(`modules/${name}/index.ts`)).toContain('requireOptionalNativeModule');
      expect(read(`modules/${name}/index.ts`)).not.toMatch(/\brequireNativeModule\b/);
    }
  });
});
