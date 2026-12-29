import type { HealthState } from '../src/types/health-bar';
import type { NeedConfig } from '../src/types/need';
import { DEFAULT_HEALTH_RATES } from '../src/utils/health-bar-utils';
import { getHealthChart } from '../src/utils/health-chart-utils';
import { buildHealthInput, type HealthSource } from '../src/utils/health-input';
import { computeHealth } from '../src/utils/health-replay';
import {
  formatHealthPoints,
  formatHp,
  getHealthCauseLabel,
  getHealthLine,
  getHealthLogText,
  getPaybackChoices,
} from '../src/utils/health-text-utils';
import { DEFAULT_NEED_CONFIGS } from '../src/utils/need-utils';
import { runSliced } from '../src/utils/run-sliced';

const H = 3_600_000;
const DAY = new Date(2026, 11, 23).getTime();
const at = (hour: number, dayOffset = 0) => DAY + dayOffset * 24 * H + hour * H;
const clock = () => '11:40 AM';

const bar = (patch: object = {}) => ({
  hp: 700,
  lostLastHour: 0,
  todayChange: 0,
  ratePerHour: 8,
  low: [],
  causes: [],
  ...patch,
});
const health = (patch: Partial<HealthState> = {}): HealthState => ({
  mind: bar(),
  body: bar(),
  shortHours: 0,
  points: [],
  log: [],
  marks: { giveIns: [], workouts: [] },
  ...patch,
});
const low = (...ids: string[]) => ids.map(needId => ({ needId, since: at(11.67), perHour: 10 }));

describe('the line under a bar', () => {
  const line = (state: HealthState, id: 'mind' | 'body' = 'mind') => getHealthLine(id, state, at(18), clock, 150).text;

  it('names what hurts it', () => {
    expect(line(health({ mind: bar({ ratePerHour: -10, low: low('social') }) }))).toBe(
      '−10/h · Social low since 11:40 AM',
    );
    expect(line(health({ mind: bar({ ratePerHour: -24, low: low('social', 'fun') }), shortHours: 1 }))).toBe(
      '−24/h · Social and Fun low · slept 1h short',
    );
    expect(line(health({ mind: bar({ ratePerHour: -30, low: low('social', 'fun', 'comfort') }) }))).toBe(
      '−30/h · Social, Fun +1 low',
    );
    expect(line(health({ mind: bar({ hp: 0, ratePerHour: -4 }), shortHours: 1 }))).toBe('−4/h · slept 1h short');
  });

  it('says it heals, is full, or waits for tonight', () => {
    expect(line(health())).toBe('+8/h · nothing low');
    expect(line(health({ mind: bar({ hp: 1000 }) }))).toBe('Full · nothing low');
    const pending = { cost: 80, name: 'Push day', minutes: 40, count: 1 };
    expect(line(health({ pending }), 'body')).toBe("+8/h · tonight's sleep pays back up to +120");
    expect(line(health({ pending }))).toBe('+8/h · nothing low');
  });
});

it('labels causes, log lines and what tonight pays back', () => {
  expect(formatHp(-79.6)).toBe('−80');
  expect(formatHp(0.2)).toBe('0');
  expect(getHealthCauseLabel({ key: 'n', kind: 'need', needId: 'fun', amount: -5 })).toBe('Fun low');
  expect(getHealthCauseLabel({ key: 'w', kind: 'workout', name: 'Push day', minutes: 40, amount: -80 })).toBe(
    'Push day 40m',
  );
  const woke = { key: 'k', ts: at(7), kind: 'woke' as const, bars: ['body' as const], minutes: 420, shortHours: 1 };
  expect(getHealthLogText({ ...woke, amount: 90 }, 8)).toEqual({
    text: 'Woke, slept 7h of 8h · workout paid back · 1h short',
    value: '+90',
  });
  const nap = { key: 'k', ts: at(15), kind: 'nap' as const, bars: ['body' as const], minutes: 120, shortHours: 1 };
  expect(getHealthLogText(nap, 8).text).toBe('Nap, 2h · still 1h short');
  expect(getHealthCauseLabel({ key: 's', kind: 'shortSleep', amount: -40 })).toBe('Short sleep');
  expect(getPaybackChoices(80, 8, DEFAULT_HEALTH_RATES)).toEqual([
    { label: '8h or more', hp: 120, full: true },
    { label: '7h', hp: 80, full: true },
    { label: 'Less', hp: 40, full: false },
  ]);
});

it('draws a week and a month with marks on the lines', () => {
  const points = Array.from({ length: 31 * 24 }, (_, i) => ({
    ts: at(12) - (31 * 24 - 1 - i) * H,
    mind: i,
    body: 1000,
  }));
  const marks = { giveIns: [at(9), at(9, -20)], workouts: [at(17, -1)] };
  const week = getHealthChart({ points, marks }, 'week', at(12));
  expect(week.lines.mind.length).toBeLessThan(90);
  expect(week.lines.mind[week.lines.mind.length - 1]).toEqual({ x: at(12), y: 743 });
  expect(week.giveIns).toEqual([{ x: at(9), y: 740 }]);
  expect(week.workouts).toHaveLength(1);
  expect(week.xLabels).toHaveLength(7);
  const month = getHealthChart({ points, marks }, 'month', at(12));
  expect(month.giveIns).toHaveLength(2);
  expect(month.lines.body.length).toBeLessThan(95);
});

describe('building the input from the app data', () => {
  const behavior = (id: string, logs: object[], patch: object = {}) =>
    ({ id, name: id, type: 'neutral', logs, metadata: {}, cooldownMinutes: 0, lastTimestamp: null, ...patch }) as never;
  const sleepRefill = { sleep: { mode: 'duration' as const, fullMinutes: 480 } };
  const needs: Record<string, NeedConfig> = {
    ...DEFAULT_NEED_CONFIGS,
    energy: { ...DEFAULT_NEED_CONFIGS.energy, refills: sleepRefill },
    fun: { ...DEFAULT_NEED_CONFIGS.fun, refills: { rivals: { mode: 'add', amount: 50 } } },
  };
  const source: HealthSource = {
    settings: { needTargets: { fun: 'both' }, rates: DEFAULT_HEALTH_RATES },
    behaviors: [
      behavior('sleep', [{ id: 's1', timestamp: at(23, -90), endTimestamp: at(31, -90) }]),
      behavior('rivals', [{ id: 'r1', timestamp: at(20, -40) }], { private: true }),
      behavior('bench', [{ id: 'b1', timestamp: at(17, -3), endTimestamp: at(17.5, -3) }], { muscles: ['chest'] }),
    ],
    categories: [],
    needs,
    checkIns: [{ id: 'c1', needId: 'thirst', ts: at(9, -2), level: 20, source: 'tap' }],
    rateHistory: {},
    spots: [],
    marks: [],
    urges: [{ behaviorId: 'rivals' }],
    timers: [],
    azmByDay: {},
    sunlight: [],
    targetSleepHours: 8,
    hidePrivate: true,
    todayStart: DAY,
  };

  it('reads every log, however old, and keeps private names private', () => {
    const input = buildHealthInput(source);
    expect(input.sleeps).toHaveLength(1);
    expect(input.workouts.map(workout => workout.minutes)).toEqual([30]);
    expect(input.giveIns).toEqual([{ ts: at(20, -40), name: 'Private' }]);
    const fun = input.needs.find(track => track.id === 'fun');
    expect(fun?.bars).toEqual(['mind', 'body']);
    expect(computeHealth(input, at(12)).startedAt).toBe(at(23, -90));
  });

  it('leaves out needs that are off or hit no bar', () => {
    const input = buildHealthInput({
      ...source,
      needs: { ...needs, thirst: { ...needs.thirst, enabled: false } },
      settings: { ...source.settings, needTargets: { social: 'off' } },
    });
    const ids = input.needs.map(track => track.id);
    expect(ids).not.toContain('thirst');
    expect(ids).not.toContain('social');
    expect(ids).toContain('hygiene');
  });
});

describe('runSliced', () => {
  it('finishes a job over several slices and can be stopped', () => {
    vi.useFakeTimers();
    let left = 100;
    const job = {
      get done() {
        return left <= 0;
      },
      advance(steps: number) {
        left -= steps;
        vi.setSystemTime(Date.now() + 5);
      },
    };
    const onDone = vi.fn();
    runSliced(job, onDone);
    expect(onDone).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(onDone).toHaveBeenCalledTimes(1);
    left = 100;
    const stop = runSliced(job, onDone);
    stop();
    vi.runAllTimers();
    expect(onDone).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});

describe('formatHealthPoints', () => {
  it('labels Body as HP and Mind as MP', () => {
    expect(formatHealthPoints({ mind: { hp: 640.4 }, body: { hp: 819.6 } })).toBe('820 HP · 640 MP');
    expect(formatHealthPoints({ mind: { hp: 0 }, body: { hp: 0 } })).toBe('0 HP · 0 MP');
  });
});
