import type { BehaviorEntry, LogEntry } from '../src/types/behavior';
import { findOtherTrackers, suggestSiteForApp } from '../src/utils/auto-track-utils';
import { OVERLAPS_COUNT_ONCE_FROM } from '../src/utils/log-overlap-utils';

vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

import { useBehaviorStore } from '../src/store/behavior-store';

const MIN = 60_000;
const T = OVERLAPS_COUNT_ONCE_FROM;
const entry = (id: string, logs: Partial<LogEntry>[], extra: Partial<BehaviorEntry>) =>
  ({ id, name: id, logs, lastTimestamp: null, metadata: {}, ...extra }) as unknown as BehaviorEntry;
const app = { packageName: 'com.clipbox.android', label: 'Clipbox', syncedUntil: 5 * MIN };
const site = { domain: 'clipbox.com', syncedUntil: 7 * MIN, computerSyncedUntil: 1, computerMarks: { mac: 9 * MIN } };

describe('suggestSiteForApp', () => {
  it('knows common apps, then sites already seen, then the package name', () => {
    expect(suggestSiteForApp({ packageName: 'com.google.android.youtube', label: 'YouTube' })).toBe('youtube.com');
    expect(suggestSiteForApp({ packageName: 'com.brand.app', label: 'Clipbox' }, ['news.com', 'clipbox.io'])).toBe(
      'clipbox.io',
    );
    expect(suggestSiteForApp({ packageName: 'com.reddit.frontpage', label: 'Reddit' })).toBe('reddit.com');
  });
  it('guesses nothing when the package name is not the app name', () => {
    expect(suggestSiteForApp({ packageName: 'com.google.android.calendar', label: 'Calendar' })).toBe('');
    expect(suggestSiteForApp({ packageName: 'clipbox', label: 'Clipbox' })).toBe('');
  });
});

describe('findOtherTrackers', () => {
  const own = entry('own', [], { autoTrackApp: app });
  const web = entry('web', [], { autoTrackSite: site });
  it('finds a live behavior that already counts the newly picked site', () => {
    const found = findOtherTrackers([own, web], own, { packageName: app.packageName, domain: site.domain });
    expect(found).toMatchObject([{ behavior: { id: 'web' }, app: false, site: true, canBringIn: true }]);
  });
  it('says nothing about archived ones or what is already saved here', () => {
    expect(findOtherTrackers([own, { ...web, archivedAt: 1 }], own, { domain: site.domain })).toEqual([]);
    const both = { ...own, autoTrackSite: site };
    expect(findOtherTrackers([both, web], both, { domain: site.domain })).toEqual([]);
  });
  it('does not offer to bring in one that also counts something else', () => {
    const other = { ...web, autoTrackApp: { ...app, packageName: 'com.else' } };
    expect(findOtherTrackers([own, other], own, { domain: site.domain })[0].canBringIn).toBe(false);
  });
});

describe('bringInTracker', () => {
  const a = { id: 'a', timestamp: T, endTimestamp: T + 38 * MIN, metadata: {}, source: 'app-usage' as const };
  const w = {
    id: 'w',
    timestamp: T + 28 * MIN,
    endTimestamp: T + 55 * MIN,
    metadata: {},
    source: 'browser-visit' as const,
  };
  const alone = { ...w, id: 'v', timestamp: T - 90 * MIN, endTimestamp: T - 80 * MIN };

  it('moves every log and the sync marks, counts overlaps once and archives the empty one', () => {
    useBehaviorStore.setState({
      behaviors: [
        entry('own', [a], { autoTrackApp: app, autoTrackSite: { domain: site.domain, syncedUntil: 99 * MIN } }),
        entry('web', [w, alone], { autoTrackSite: site }),
      ],
      categories: [],
      tasks: [],
    });
    useBehaviorStore.getState().bringInTracker('web', 'own');
    const [own, web] = useBehaviorStore.getState().behaviors;
    expect(own.logs.map(l => l.id).sort()).toEqual(['a', 'v']);
    expect(own.logs.find(l => l.id === 'a')).toMatchObject({ endTimestamp: T + 55 * MIN });
    expect(own.autoTrackApp).toEqual(app);
    expect(own.autoTrackSite).toEqual(site);
    expect(web.logs).toEqual([]);
    expect(web.archivedAt).toBeDefined();
    expect(web.autoTrackSite).toBeUndefined();
    expect(web.autoTrackStopped?.['site:clipbox.com']).toBeDefined();
  });

  it('logs nothing twice when the visits are read again afterwards', () => {
    const before = useBehaviorStore.getState().behaviors[0].logs;
    useBehaviorStore
      .getState()
      .applyBrowserSiteSessions(
        [{ host: 'clipbox.com', start: w.timestamp, end: w.endTimestamp }],
        T + 60 * MIN,
        0,
        'other-browser',
      );
    expect(useBehaviorStore.getState().behaviors[0].logs).toEqual(before);
    expect(useBehaviorStore.getState().behaviors[1].logs).toEqual([]);
  });
});

describe('phone and computer at once', () => {
  it('ends as one log whichever syncs last, and after cloud sync brings both', () => {
    const start = () =>
      useBehaviorStore.setState({
        behaviors: [
          entry('own', [], {
            autoTrackApp: { ...app, syncedUntil: T },
            autoTrackSite: { domain: site.domain, syncedUntil: T, computerSyncedUntil: T },
          }),
        ],
      });
    const phone = () =>
      useBehaviorStore
        .getState()
        .applyAppUsageSessions([{ packageName: app.packageName, start: T, end: T + 38 * MIN }], [], T + 60 * MIN);
    const computer = () =>
      useBehaviorStore
        .getState()
        .applyBrowserSiteSessions(
          [{ host: 'www.clipbox.com', start: T + 28 * MIN, end: T + 55 * MIN }],
          T + 60 * MIN,
          0,
          'mac',
        );
    for (const order of [
      [phone, computer],
      [computer, phone],
    ]) {
      start();
      for (const run of order) run();
      const { logs } = useBehaviorStore.getState().behaviors[0];
      expect(logs).toHaveLength(1);
      expect(logs[0]).toMatchObject({
        timestamp: T,
        endTimestamp: T + 55 * MIN,
        sources: ['app-usage', 'browser-visit'],
      });
    }
    useBehaviorStore.setState({
      behaviors: [
        entry(
          'own',
          [
            { id: 'a', timestamp: T, endTimestamp: T + 38 * MIN, metadata: {}, source: 'app-usage' },
            { id: 'w', timestamp: T + 28 * MIN, endTimestamp: T + 55 * MIN, metadata: {}, source: 'browser-visit' },
          ],
          { autoTrackApp: app },
        ),
      ],
    });
    useBehaviorStore.getState().countOverlapsOnce();
    expect(useBehaviorStore.getState().behaviors[0].logs).toHaveLength(1);
  });
});
