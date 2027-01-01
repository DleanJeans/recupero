import type { AutoTrackMacApp, BehaviorEntry, LogEntry } from '../src/types/behavior';

vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

import { useBehaviorStore } from '../src/store/behavior-store';
import { mergeRecord } from '../src/utils/cloud-sync-records';
import {
  getAutoTrackMacApp,
  getMacTrackedText,
  type MacBlock,
  mergeMacBlocksIntoLogs,
  parseMacApps,
  parseMacBlocks,
} from '../src/utils/mac-usage-utils';

const MIN = 60_000;
const block = (id: string, start: number, end: number, app = 'claude'): MacBlock => ({
  id: `mac-${id}`,
  app,
  start,
  end,
});

describe('time from the Mac app', () => {
  it('keeps only well-formed blocks and apps', () => {
    const text = JSON.stringify([
      { id: 'mac-1', app: 'claude', start: 0, end: MIN },
      { id: '1', app: 'claude', start: 0, end: MIN },
      { id: 'mac-2', app: 'claude', start: MIN, end: 0 },
      { id: 'mac-3', app: 'claude', start: 0, end: 500 * MIN },
      null,
    ]);
    expect(parseMacBlocks(text, 10 * MIN)).toEqual([block('1', 0, MIN)]);
    expect(parseMacBlocks(text, 10 * MIN, 'day-ab-cd-20000')[0].device).toBe('ab-cd');
    expect(parseMacBlocks('not json', 0)).toEqual([]);
    expect(parseMacBlocks(undefined, 0)).toEqual([]);
  });

  it('joins the apps of two Macs, most used first', () => {
    const icon = 'data:image/png;base64,AAAA';
    const apps = parseMacApps([
      JSON.stringify([
        { id: 'claude', label: 'Claude', ms: 5, icon },
        { id: 'notes', label: 'Notes', ms: 8, icon: 'https://example.com/x.png' },
      ]),
      JSON.stringify([{ id: 'claude', label: 'Claude', ms: 6 }]),
    ]);
    expect(apps).toEqual([
      { bundleId: 'claude', label: 'Claude', ms: 11, icon },
      { bundleId: 'notes', label: 'Notes', ms: 8, icon: undefined },
    ]);
  });

  it('tells the Mac the tracked apps once each, in a steady order', () => {
    const track = (bundleId: string, archivedAt?: number) => ({
      archivedAt,
      autoTrackMacApp: { bundleId, label: bundleId, syncedUntil: 0 },
    });
    const text = getMacTrackedText([track('b'), track('a'), track('b'), track('c', 1), {}], 3, 4);
    expect(JSON.parse(text)).toEqual({ apps: ['a', 'b'], mergeGapMin: 3, dayCutoffHour: 4 });
  });

  it('adds each block once and does not bring a deleted log back', () => {
    const first = mergeMacBlocksIntoLogs([], [block('2', 20 * MIN, 30 * MIN), block('1', 0, 10 * MIN)], 0);
    expect(first.logs.map(l => l.id)).toEqual(['mac-1', 'mac-2']);
    expect(first.logs[0]).toMatchObject({ timestamp: 0, endTimestamp: 10 * MIN, source: 'mac-app' });
    expect(first.syncedUntil).toBe(30 * MIN);

    const kept = first.logs.slice(1);
    const again = mergeMacBlocksIntoLogs(kept, [block('1', 0, 10 * MIN), block('2', 20 * MIN, 30 * MIN)], 30 * MIN);
    expect(again.logs).toBe(kept);
  });

  it('gives one log when the phone and the web both add it', () => {
    const add = () => {
      const { logs, syncedUntil } = mergeMacBlocksIntoLogs([], [block('1', 0, 10 * MIN)], 0);
      return {
        kind: 'item' as const,
        id: 'recupero-behaviors/behaviors/b',
        data: JSON.stringify({ id: 'b', logs, syncedUntil }),
      };
    };
    const merged = JSON.parse(mergeRecord(add(), add()).data as string) as { logs: LogEntry[] };
    expect(merged.logs).toHaveLength(1);
  });

  it('logs to the behavior that tracks the app, and leaves the store alone when nothing is new', () => {
    const autoTrackMacApp: AutoTrackMacApp = { bundleId: 'claude', label: 'Claude', syncedUntil: 0 };
    useBehaviorStore.setState({
      behaviors: [
        { id: 'b', name: 'Claude', logs: [], lastTimestamp: null, autoTrackMacApp },
        { id: 'other', name: 'Other', logs: [], lastTimestamp: null },
      ] as unknown as BehaviorEntry[],
    });
    const { applyMacBlocks } = useBehaviorStore.getState();
    applyMacBlocks([block('1', 0, 10 * MIN), block('2', 0, 10 * MIN, 'xcode')]);
    const [b, other] = useBehaviorStore.getState().behaviors;
    expect(b.logs.map(l => l.id)).toEqual(['mac-1']);
    expect(b.lastTimestamp).toBe(10 * MIN);
    expect(b.autoTrackMacApp?.syncedUntil).toBe(10 * MIN);
    expect(other.logs).toEqual([]);

    const before = useBehaviorStore.getState().behaviors;
    applyMacBlocks([block('1', 0, 10 * MIN)]);
    expect(useBehaviorStore.getState().behaviors).toBe(before);
  });

  it('starts a newly picked app a week back and keeps the mark of a saved one', () => {
    const now = new Date(2026, 11, 24, 21, 0).getTime();
    const fresh = getAutoTrackMacApp({ bundleId: 'claude', label: 'Claude' }, undefined, 0, now);
    expect(fresh?.syncedUntil).toBe(new Date(2026, 11, 17).getTime());
    const saved: AutoTrackMacApp = { bundleId: 'claude', label: 'Old', syncedUntil: 5 };
    expect(getAutoTrackMacApp({ bundleId: 'claude', label: 'Claude' }, saved, 0, now)).toEqual({
      ...saved,
      label: 'Claude',
    });
    expect(getAutoTrackMacApp(undefined, saved, 0, now)).toBeUndefined();
  });

  it('follows each Mac on its own, so one that sends late is still logged', () => {
    const autoTrackMacApp: AutoTrackMacApp = { bundleId: 'claude', label: 'Claude', syncedUntil: 0 };
    useBehaviorStore.setState({
      behaviors: [
        { id: 'b', name: 'Claude', logs: [], lastTimestamp: null, autoTrackMacApp },
      ] as unknown as BehaviorEntry[],
    });
    const { applyMacBlocks } = useBehaviorStore.getState();
    applyMacBlocks([{ ...block('a', 100 * MIN, 110 * MIN), device: 'a' }]);
    applyMacBlocks([{ ...block('b', 20 * MIN, 30 * MIN), device: 'b' }]);
    expect(useBehaviorStore.getState().behaviors[0].logs.map(l => l.id)).toEqual(['mac-a', 'mac-b']);
  });

  it('adds only the new part when a raised merge gap joins a block to handled time', () => {
    const { logs } = mergeMacBlocksIntoLogs([], [block('1', 0, 30 * MIN)], 10 * MIN);
    expect(logs).toMatchObject([{ timestamp: 10 * MIN, endTimestamp: 30 * MIN, id: `mac-1+${30 * MIN}` }]);
  });
});

describe('Mac time next to phone time', () => {
  it('counts an overlap with a phone log once', () => {
    const start = Date.UTC(2027, 0, 1, 10);
    const min = 60_000;
    useBehaviorStore.setState({
      behaviors: [
        {
          id: 'b',
          name: 'Claude',
          type: 'neutral',
          autoTrackMacApp: { bundleId: 'com.anthropic.claudefordesktop', label: 'Claude', syncedUntil: start },
          logs: [{ id: 'phone', timestamp: start, endTimestamp: start + 10 * min, metadata: {}, source: 'app-usage' }],
        } as never,
      ],
    });
    useBehaviorStore
      .getState()
      .applyMacBlocks([
        { id: 'mac-1', app: 'com.anthropic.claudefordesktop', start: start + 5 * min, end: start + 20 * min },
      ]);
    const [log, ...rest] = useBehaviorStore.getState().behaviors[0].logs;
    expect(rest).toHaveLength(0);
    expect(log.endTimestamp).toBe(start + 20 * min);
  });
});
