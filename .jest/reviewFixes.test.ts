import { getAppFormFill, getAutoTrackApp, getAutoTrackSite, getAutoTrackStopped } from '../src/utils/app-usage-utils';
import { countRowsBelow } from '../src/utils/away-report-utils';
import { filterExtensionSites } from '../src/utils/browser-extension-utils';
import { SYNCED_KEYS } from '../src/utils/cloud-sync-records';
import { mergeSyncedLevels, stampLevelTimes, withLoweredLevels } from '../src/utils/level-up-utils';

const NOW = new Date(2026, 11, 20, 15).getTime();
const HOUR = 3600_000;
const app = { packageName: 'a.b', label: 'App' };

describe('auto-track turned off and on again', () => {
  it('starts where it stopped, so deleted logs stay deleted', () => {
    const on = getAutoTrackApp(app, undefined, 0, NOW - 5 * HOUR);
    const stopped = getAutoTrackStopped(undefined, { autoTrackApp: on }, {}, NOW - HOUR);
    expect(getAutoTrackApp(app, undefined, 0, NOW, stopped)?.syncedUntil).toBe(NOW - HOUR);
    // Another app still gets the last 7 days
    expect(getAutoTrackApp({ packageName: 'c', label: 'C' }, undefined, 0, NOW, stopped)?.syncedUntil).toBeLessThan(
      NOW - 6 * 24 * HOUR,
    );
  });

  it('does the same for a website, computer visits included', () => {
    const stopped = getAutoTrackStopped(undefined, { autoTrackSite: { domain: 'x.com', syncedUntil: 0 } }, {}, NOW);
    expect(getAutoTrackSite('x.com', undefined, 0, NOW + HOUR, stopped)).toEqual({
      domain: 'x.com',
      syncedUntil: NOW,
      computerSyncedUntil: NOW,
    });
    expect(getAutoTrackSite('x.com', undefined, 0, NOW + 48 * HOUR, stopped)?.computerSyncedUntil).toBeUndefined();
  });
});

describe('switching apps on a new behavior', () => {
  it('replaces what the first app filled, but not what was typed', () => {
    const filled = { name: 'First', icon: 'icon1' };
    const next = { label: 'Second' };
    expect(getAppFormFill(next, filled, 'icon2', filled)).toEqual({ name: 'Second', icon: 'icon2' });
    expect(getAppFormFill(next, { name: 'Mine', icon: '🎮' }, 'icon2', filled)).toEqual({});
  });
});

describe('site picker', () => {
  const sites = ['youtube.com', 'recupero.expo.app', 'localhost.dev'].map(domain => ({ domain, ms: 1 }));

  it('matches a full address and leaves Recupero out', () => {
    expect(filterExtensionSites(sites, 'https://www.youtube.com/watch').map(s => s.domain)).toEqual(['youtube.com']);
    expect(filterExtensionSites(sites, '', 'localhost.dev').map(s => s.domain)).toEqual(['youtube.com']);
  });
});

describe('x more hint', () => {
  it('counts a row until more than half of it shows', () => {
    const rows = [{ key: 'a', y: 90, height: 60 }];
    expect(countRowsBelow(rows, 0, 100)).toBe(1);
    expect(countRowsBelow(rows, 30, 100)).toBe(0);
  });
});

describe('synced ranks', () => {
  it('keeps a rank lost to decay lost', () => {
    const times = stampLevelTimes({ a: 3, b: 1 }, { a: 2, b: 1 }, {}, 100);
    expect(times).toEqual({ a: 100 });
    const merged = mergeSyncedLevels({ levels: { a: 2, b: 1 }, levelTimes: times }, { levels: { a: 3, b: 2 } });
    expect(merged.levels).toEqual({ a: 2, b: 2 });
    const seen = withLoweredLevels({ a: { level: 3, xp: 999 } }, { levels: { a: 3 } }, merged);
    expect(seen.a.level).toBe(2);
  });

  it('sends the wake-up bonus and the ranks before the logs', () => {
    expect(SYNCED_KEYS.slice(0, 2)).toEqual(['recupero-wake-bonus', 'recupero-level-up']);
    expect(SYNCED_KEYS.indexOf('recupero-behaviors')).toBeGreaterThan(1);
  });
});
