import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

describe('pnpm iphone', () => {
  let dir: string;

  beforeEach(() => {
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
      node: 'echo "node $*" >> calls',
      pnpm: 'echo "$*" >> calls\ncase "$*" in *prebuild*) rm -rf ios; mkdir ios;; esac',
    };
    for (const [name, body] of Object.entries(stubs)) {
      writeFileSync(path.join(dir, 'bin', name), `#!/bin/sh\n${body}\n`);
      chmodSync(path.join(dir, 'bin', name), 0o755);
    }
    writeFileSync(path.join(dir, 'calls'), '');
    const { status } = spawnSync('bash', [path.join(dir, 'scripts/iphone.sh'), ...args], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${path.join(dir, 'bin')}:${process.env.PATH}` },
    });
    return { status, calls: readFileSync(path.join(dir, 'calls'), 'utf8') };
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
});
