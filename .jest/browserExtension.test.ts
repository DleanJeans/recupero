import { createRequire } from 'node:module';
import type { BehaviorEntry } from '../src/types/behavior';
import {
  filterExtensionSites,
  getExtensionTrackedSites,
  isExtensionOutdated,
  parseExtensionSites,
  parseExtensionVisits,
} from '../src/utils/browser-extension-utils';

vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

import { useBehaviorStore } from '../src/store/behavior-store';

const require = createRequire(import.meta.url);
const T = require('../extension/src/tracker-core.js');
const { manifestFor } = require('../scripts/build-extension.js');

const MIN = 60_000;

describe('extension tracker', () => {
  it('reads the site from a tab address', () => {
    expect(T.hostOf('https://www.youtube.com/watch?v=1')).toBe('youtube.com');
    expect(T.hostOf('chrome://newtab/')).toBe('');
    expect(T.hostOf(undefined)).toBe('');
  });

  it('closes a visit when the site changes and starts the next', () => {
    let s = T.step({}, 'youtube.com', 0);
    s = T.step(s, 'youtube.com', 1 * MIN);
    s = T.step(s, 'reddit.com', 2 * MIN);
    expect(s.visits).toEqual([{ host: 'youtube.com', start: 0, end: 2 * MIN }]);
    expect(s.current).toMatchObject({ host: 'reddit.com', start: 2 * MIN });
    s = T.step(s, '', 3 * MIN);
    expect(s.current).toBeNull();
    expect(s.visits[1]).toEqual({ host: 'reddit.com', start: 2 * MIN, end: 3 * MIN });
  });

  it('ends a stale visit at its last check (computer slept)', () => {
    let s = T.step({}, 'youtube.com', 0);
    s = T.step(s, 'youtube.com', 1 * MIN);
    s = T.step(s, 'youtube.com', 60 * MIN);
    expect(s.visits).toEqual([{ host: 'youtube.com', start: 0, end: 1 * MIN }]);
    expect(s.current).toMatchObject({ start: 60 * MIN });
  });

  it('joins same-site visits a few seconds apart', () => {
    const v = T.addVisit([{ host: 'a.com', start: 0, end: 10_000 }], { host: 'a.com', start: 12_000, end: 20_000 });
    expect(v).toEqual([{ host: 'a.com', start: 0, end: 20_000 }]);
  });

  it('sends only tracked sites, the running visit cut at now', () => {
    const state = {
      visits: [
        { host: 'm.youtube.com', start: 0, end: MIN },
        { host: 'github.com', start: MIN, end: 2 * MIN },
      ],
      current: { host: 'youtube.com', start: 3 * MIN, lastSeen: 4 * MIN },
    };
    expect(T.visitsToSend(state, ['youtube.com'], 5 * MIN)).toEqual([
      { host: 'm.youtube.com', start: 0, end: MIN },
      { host: 'youtube.com', start: 3 * MIN, end: 5 * MIN },
    ]);
  });

  it('totals today per site, longest first', () => {
    const now = new Date(2026, 11, 18, 12).getTime();
    const start = new Date(2026, 11, 18, 3).getTime();
    const state = {
      visits: [
        { host: 'a.com', start: start - 2 * MIN, end: start + 60 * MIN },
        { host: 'b.com', start: start + 2 * 60 * MIN, end: start + 4 * 60 * MIN },
      ],
    };
    const totals = T.todayTotals(state, now, 4);
    expect(totals.map((t: { host: string }) => t.host)).toEqual(['b.com']);
    expect(T.todayTotals(state, now, 0)[1]).toEqual({ host: 'a.com', ms: 62 * MIN });
    expect(T.formatDuration(65 * MIN)).toBe('1h 05m');
  });

  it('lists sites seen this week by time and filters them for the picker', () => {
    const now = 10 * 60 * MIN;
    const state = {
      visits: [
        { host: 'a.com', start: 0, end: 5 * MIN },
        { host: 'b.com', start: 6 * MIN, end: 16 * MIN },
      ],
      current: { host: 'a.com', start: now - 8 * MIN, lastSeen: now },
    };
    expect(T.recentSites(state, now)).toEqual([
      { host: 'a.com', ms: 13 * MIN },
      { host: 'b.com', ms: 10 * MIN },
    ]);
    const sites = parseExtensionSites([
      { host: 'm.youtube.com', ms: 5 },
      { host: 'youtube.com', ms: 10 },
      { host: 'bad' },
      'x',
    ]);
    expect(sites[0].ms).toBe(10);
    expect(parseExtensionSites(undefined)).toEqual([]);
    expect(
      filterExtensionSites(
        [
          { domain: 'a.com', ms: 1 },
          { domain: 'b.org', ms: 1 },
        ],
        'a.com',
      ),
    ).toEqual([]);
    expect(
      filterExtensionSites(
        [
          { domain: 'a.com', ms: 1 },
          { domain: 'b.org', ms: 1 },
        ],
        'org',
      ),
    ).toHaveLength(1);
  });

  it('flags extensions older than 0.2.0 as outdated', () => {
    expect(isExtensionOutdated(null)).toBe(false);
    expect(isExtensionOutdated('0.1.0')).toBe(true);
    expect(isExtensionOutdated('0.2.0')).toBe(false);
    expect(isExtensionOutdated('0.10.1')).toBe(false);
  });

  it('builds a manifest with the bridge on the app site for both browsers', () => {
    const chrome = manifestFor('chrome', '0.1.0');
    expect(chrome.permissions).toEqual(expect.arrayContaining(['tabs', 'idle', 'alarms', 'storage']));
    expect(chrome.content_scripts[0].matches).toContain('https://recupero.expo.app/*');
    expect(chrome.background.service_worker).toBe('background.js');
    expect(manifestFor('firefox', '0.1.0').background.scripts).toEqual([
      'config.js',
      'tracker-core.js',
      'background.js',
    ]);
  });
});

describe('web app side', () => {
  it('lists each tracked site once, skipping archived behaviors', () => {
    const sites = getExtensionTrackedSites([
      { name: 'YouTube', autoTrackSite: { domain: 'youtube.com', syncedUntil: 0 } },
      { name: 'Old', archivedAt: 1, autoTrackSite: { domain: 'reddit.com', syncedUntil: 0 } },
      { name: 'YT again', autoTrackSite: { domain: 'youtube.com', syncedUntil: 0 } },
      { name: 'Plain' },
    ]);
    expect(sites).toEqual([{ domain: 'youtube.com', name: 'YouTube' }]);
  });

  it('drops malformed visits', () => {
    expect(
      parseExtensionVisits(
        [
          { host: 'YouTube.com', start: 0, end: 10 },
          { host: 'x.com', start: 10, end: 5 },
          { host: 5, start: 0, end: 1 },
          null,
        ],
        100,
      ),
    ).toEqual([{ host: 'youtube.com', start: 0, end: 10 }]);
    expect(parseExtensionVisits('nope', 0)).toEqual([]);
  });

  it('logs computer visits apart from the phone, with their own synced mark', () => {
    const behavior = {
      id: 'yt',
      name: 'YouTube',
      logs: [{ id: 'phone', timestamp: 0, endTimestamp: 10 * MIN, metadata: {}, source: 'site-visit' }],
      autoTrackSite: { domain: 'youtube.com', syncedUntil: 100 * MIN },
    } as unknown as BehaviorEntry;
    useBehaviorStore.setState({ behaviors: [behavior] });
    const apply = useBehaviorStore.getState().applyBrowserSiteSessions;

    // Earlier than the phone's synced mark, but the computer never synced: counted from the fallback start
    apply([{ host: 'www.youtube.com', start: 20 * MIN, end: 30 * MIN }], 40 * MIN, 0, 'a');
    let b = useBehaviorStore.getState().behaviors[0];
    expect(b.logs).toHaveLength(2);
    expect(b.logs[1]).toMatchObject({ timestamp: 20 * MIN, endTimestamp: 30 * MIN, source: 'browser-visit' });
    expect(b.autoTrackSite).toEqual({
      domain: 'youtube.com',
      syncedUntil: 100 * MIN,
      computerSyncedUntil: 0,
      computerMarks: { a: 40 * MIN },
    });

    // Sent again with the next visit: the first isn't logged twice, the visit before the mark is skipped
    apply(
      [
        { host: 'youtube.com', start: 20 * MIN, end: 30 * MIN },
        { host: 'youtube.com', start: 50 * MIN, end: 55 * MIN },
        { host: 'github.com', start: 60 * MIN, end: 70 * MIN },
      ],
      80 * MIN,
      0,
      'a',
    );
    b = useBehaviorStore.getState().behaviors[0];
    expect(b.logs.filter(l => l.source === 'browser-visit')).toHaveLength(2);
    expect(b.autoTrackSite?.computerMarks).toEqual({ a: 80 * MIN });
  });

  it('grows a log that was sent while the visit was still running', () => {
    const behavior = {
      id: 'yt',
      name: 'YouTube',
      logs: [],
      autoTrackSite: { domain: 'youtube.com', syncedUntil: 0 },
    } as unknown as BehaviorEntry;
    useBehaviorStore.setState({ behaviors: [behavior] });
    const apply = useBehaviorStore.getState().applyBrowserSiteSessions;
    apply([{ host: 'youtube.com', start: 0, end: 5 * MIN }], 5 * MIN, 0, 'a');
    apply([{ host: 'youtube.com', start: 0, end: 30 * MIN }], 30 * MIN, 0, 'a');
    const { logs } = useBehaviorStore.getState().behaviors[0];
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({ timestamp: 0, endTimestamp: 30 * MIN });
  });

  const youtube = (autoTrackSite: object, logs: object[] = []) =>
    ({
      id: 'yt',
      name: 'YouTube',
      logs,
      autoTrackSite: { domain: 'youtube.com', syncedUntil: 0, ...autoTrackSite },
    }) as unknown as BehaviorEntry;
  const visit = (start: number, end: number) => ({ host: 'youtube.com', start: start * MIN, end: end * MIN });
  const saved = () => useBehaviorStore.getState().behaviors[0];

  it('logs visits a second browser hands over after another browser logged later ones (REC-75)', () => {
    useBehaviorStore.setState({ behaviors: [youtube({})] });
    const apply = useBehaviorStore.getState().applyBrowserSiteSessions;
    apply([visit(100, 110)], 120 * MIN, 0, 'a');
    // The next day starts, so B's own fallback would be too late for its waiting visits
    apply([visit(20, 50)], 130 * MIN, 125 * MIN, 'b');
    expect(saved().logs.map(l => [l.timestamp / MIN, (l.endTimestamp ?? 0) / MIN])).toEqual([
      [100, 110],
      [20, 50],
    ]);
    expect(saved().autoTrackSite?.computerMarks).toEqual({ a: 120 * MIN, b: 130 * MIN });
    // Sent again: nothing twice, and a deleted log stays deleted in either browser
    useBehaviorStore.setState({ behaviors: [{ ...saved(), logs: [] }] });
    apply([visit(100, 110)], 131 * MIN, 0, 'a');
    apply([visit(20, 50)], 131 * MIN, 0, 'b');
    expect(saved().logs).toHaveLength(0);
  });

  it('starts each browser from the old shared mark, so an update logs nothing twice', () => {
    useBehaviorStore.setState({ behaviors: [youtube({ computerSyncedUntil: 60 * MIN })] });
    const apply = useBehaviorStore.getState().applyBrowserSiteSessions;
    apply([visit(10, 20), visit(70, 80)], 90 * MIN, 0, 'a');
    expect(saved().logs).toHaveLength(1);
    expect(saved().logs[0].timestamp).toBe(70 * MIN);
    expect(saved().autoTrackSite?.computerSyncedUntil).toBe(60 * MIN);
  });

  it('adds up many stretches under a minute (REC-75)', () => {
    useBehaviorStore.setState({ behaviors: [youtube({})] });
    const stretches = [0, 1, 2].map(i => ({ host: 'youtube.com', start: i * MIN, end: i * MIN + 50_000 }));
    useBehaviorStore.getState().applyBrowserSiteSessions(stretches, 5 * MIN, 0, 'a');
    expect(saved().logs).toHaveLength(1);
    expect(saved().logs[0]).toMatchObject({ id: 'visit-yt-0', timestamp: 0, endTimestamp: 2 * MIN + 50_000 });
  });
});
