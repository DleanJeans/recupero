import { createVisitTracker } from '../src/utils/screen-use-tracker';
import {
  addScreenUse,
  formatLastOpened,
  neglectLevel,
  sortScreenUse,
  summarizeScreenUse,
} from '../src/utils/screen-use-utils';

const DAY = 86_400_000;

describe('screen use records', () => {
  const visit = { screenId: 'timer', day: '2027-01-02', deviceId: 'a', at: 10 };

  it('adds up one record per screen, day and device', () => {
    let days = addScreenUse([], visit, { opens: 1 });
    days = addScreenUse(days, visit, { ms: 500 });
    days = addScreenUse(days, { ...visit, deviceId: 'b', at: 20 }, { opens: 1 });
    expect(days).toHaveLength(2);
    expect(days[0]).toMatchObject({ opens: 1, ms: 500, lastAt: 10 });
  });

  it('limits counts to the range but keeps when it was last opened', () => {
    const days = addScreenUse([], { ...visit, day: '2026-12-01' }, { opens: 3, ms: 900 });
    expect(summarizeScreenUse(days, ['timer', 'mood'], '2027-01-01')).toEqual([
      { screenId: 'timer', opens: 0, ms: 0, lastAt: 10 },
      { screenId: 'mood', opens: 0, ms: 0, lastAt: null },
    ]);
  });

  it('puts the most neglected first, and flips', () => {
    const rows = [
      { screenId: 'often', opens: 9, ms: 1, lastAt: 200 },
      { screenId: 'never', opens: 0, ms: 0, lastAt: null },
      { screenId: 'old', opens: 2, ms: 50, lastAt: 100 },
    ];
    expect(sortScreenUse(rows, 'last', false).map(row => row.screenId)).toEqual(['never', 'old', 'often']);
    expect(sortScreenUse(rows, 'opens', true).map(row => row.screenId)).toEqual(['often', 'old', 'never']);
    expect(sortScreenUse(rows, 'time', false).map(row => row.screenId)).toEqual(['never', 'often', 'old']);
  });

  it('says how long ago and how neglected', () => {
    expect(formatLastOpened(null, DAY)).toBe('Never opened');
    expect(formatLastOpened(0, DAY)).toBe('1 day ago');
    expect(neglectLevel(0, 2 * DAY)).toBe('none');
    expect(neglectLevel(0, 3 * DAY)).toBe('some');
    expect(neglectLevel(0, 7 * DAY)).toBe('high');
  });
});

describe('visit tracker', () => {
  const setup = () => {
    let time = 0;
    const log: string[] = [];
    const tracker = createVisitTracker(
      { onOpen: id => log.push(`open ${id}`), onTime: (id, _since, ms) => log.push(`${id} ${ms}`) },
      route => ['Dashboard', 'Cues', 'Health', 'ScreenUse'].includes(route),
      () => time,
    );
    return { tracker, log, wait: (ms: number) => (time += ms) };
  };
  const cues = { screenId: 'cues', route: 'Cues' };

  it('counts a sidebar opening, including pages opened from it', () => {
    const { tracker, log, wait } = setup();
    tracker.open(cues, false);
    tracker.routesChanged(['Dashboard', 'Cues']);
    wait(5);
    tracker.routesChanged(['Dashboard', 'Cues', 'CueForm']);
    wait(5);
    tracker.routesChanged(['Cues', 'Dashboard']);
    expect(log).toEqual(['open cues', 'cues 10']);
  });

  it('ignores screens not opened from the sidebar, such as a preview or going back', () => {
    const { tracker, log } = setup();
    tracker.routesChanged(['ScreenUse']);
    tracker.routesChanged(['ScreenUse', 'Health']);
    tracker.routesChanged(['ScreenUse']);
    expect(log).toEqual([]);
  });

  it('leaves out time away from the app', () => {
    const { tracker, log, wait } = setup();
    tracker.open(cues, true);
    wait(3);
    tracker.pause();
    wait(100);
    tracker.resume();
    wait(4);
    tracker.open(cues, true);
    tracker.routesChanged(['Health']);
    expect(log).toEqual(['open cues', 'cues 3', 'cues 4']);
  });
});
