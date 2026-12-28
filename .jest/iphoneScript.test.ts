import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

describe('pnpm iphone', () => {
  let dir: string;
  /** What `eas env:exec` prints: the client id once signed in to Expo */
  let fromEas: string;

  beforeEach(() => {
    fromEas = '1-eas.apps.googleusercontent.com';
    dir = mkdtempSync(path.join(tmpdir(), 'iphone-'));
    for (const sub of ['scripts', 'bin', 'plugins']) mkdirSync(path.join(dir, sub));
    copyFileSync(path.join(__dirname, '../scripts/iphone.sh'), path.join(dir, 'scripts/iphone.sh'));
    writeFileSync(path.join(dir, 'package.json'), '{}');
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const run = (...args: string[]) => {
    // Stand-ins for the Mac and pnpm: log each call, and make ios/ on prebuild
    const stubs = {
      uname: 'echo Darwin',
      shasum: 'cat "$@" | cksum',
      node: 'echo "node $* id=$GOOGLE_HEALTH_CLIENT_ID" >> calls',
      pnpm: `echo "$*" >> calls\ncase "$*" in *prebuild*) rm -rf ios; mkdir ios;; *env:exec*) ${fromEas ? `echo ${fromEas}` : 'exit 1'};; esac`,
    };
    for (const [name, body] of Object.entries(stubs)) {
      writeFileSync(path.join(dir, 'bin', name), `#!/bin/sh\n${body}\n`);
      chmodSync(path.join(dir, 'bin', name), 0o755);
    }
    writeFileSync(path.join(dir, 'calls'), '');
    const { GOOGLE_HEALTH_CLIENT_ID: _id, ...env } = process.env;
    const { status, stderr } = spawnSync('bash', [path.join(dir, 'scripts/iphone.sh'), ...args], {
      encoding: 'utf8',
      env: { ...env, PATH: `${path.join(dir, 'bin')}:${process.env.PATH}` },
    });
    return { status, stderr, calls: readFileSync(path.join(dir, 'calls'), 'utf8') };
  };

  it('rebuilds ios/ only when native inputs change or --clean is passed', () => {
    const prebuilds = (...args: string[]) => {
      const { status, calls } = run(...args);
      expect(status).toBe(0);
      expect(calls).toContain('node scripts/installIphone.js');
      return calls.includes('expo prebuild');
    };
    expect(prebuilds()).toBe(true);
    expect(prebuilds()).toBe(false);
    writeFileSync(path.join(dir, 'plugins/new.js'), 'module.exports = 1;');
    expect(prebuilds()).toBe(true);
    expect(prebuilds()).toBe(false);
    expect(prebuilds('--clean')).toBe(true);
  });

  it("builds Google sign-in's client id in, from .env.local before EAS", () => {
    expect(run().calls).toContain('installIphone.js id=1-eas.apps.googleusercontent.com');
    writeFileSync(path.join(dir, '.env.local'), 'GOOGLE_HEALTH_CLIENT_ID="2-env.apps.googleusercontent.com"\n');
    const { calls } = run();
    expect(calls).toContain('installIphone.js id=2-env.apps.googleusercontent.com');
    expect(calls).not.toContain('env:exec');
  });

  it('stops before the long build when nobody is signed in to Expo', () => {
    fromEas = '';
    const { status, stderr, calls } = run();
    expect(status).toBe(1);
    expect(stderr).toContain('eas-cli@latest login');
    expect(calls).not.toContain('prebuild');
  });
});
