import type { HealthWorkout } from '../src/types/health-bar';
import type { AdenosineSleep } from '../src/utils/adenosine-utils';
import {
  DEFAULT_HEALTH_RATES,
  getHealthWorkouts,
  getNeedHealthTarget,
  getNextHealthTarget,
  isWorkoutBehavior,
} from '../src/utils/health-bar-utils';
import {
  computeHealth,
  type EventNeedTrack,
  getPaybackPct,
  type HealthInput,
  HealthReplay,
} from '../src/utils/health-replay';

const H = 3_600_000;
const M = 60_000;
/** Midnight of the day the tests call today. */
const DAY = new Date(2026, 11, 23).getTime();
const at = (hour: number, dayOffset = 0) => DAY + dayOffset * 24 * H + hour * H;

const input = (patch: Partial<HealthInput> = {}): HealthInput => ({
  rates: DEFAULT_HEALTH_RATES,
  needs: [],
  sleeps: [],
  targetSleepHours: 8,
  workouts: [],
  azmByDay: {},
  sunlight: [],
  giveIns: [],
  todayStart: DAY,
  ...patch,
});
const sleep = (start: number, hours: number): AdenosineSleep => ({
  start,
  end: start + hours * H,
  asleepHours: hours,
  behaviorId: 'sleep',
  logId: `s${start}`,
});
const need = (id: string, fromLevel: number, ts: number, patch: Partial<EventNeedTrack> = {}): EventNeedTrack => ({
  id,
  bars: ['mind'],
  cravingLine: 30,
  nudgeLine: 15,
  paused: [],
  events: [{ ts, kind: 'set', level: fromLevel, checkIn: true, logId: `${id}${ts}` }],
  rates: [],
  // 10 points an hour.
  defaultEmptyHours: 10,
  ...patch,
});
const workout = (start: number, minutes: number): HealthWorkout => ({
  id: `w${start}`,
  name: 'Push day',
  start,
  end: start + minutes * M,
  minutes,
});
/** No calm healing, so damage shows on its own. */
const noCalm = { ...DEFAULT_HEALTH_RATES, calmPerHour: 0 };

describe('low needs', () => {
  it('costs 10, 20 and 30 an hour as the level falls past each line', () => {
    // 30% at 8:00 (on the line): low until 15% at 9:30, nudge band until 0% at 11:00, then empty.
    const state = computeHealth(input({ rates: noCalm, needs: [need('fun', 30, at(8))] }), at(13));
    expect(state.mind.hp).toBeCloseTo(1000 - 15 - 30 - 60);
    expect(state.body.hp).toBe(1000);
    expect(state.mind.low).toEqual([{ needId: 'fun', since: at(8), perHour: 30 }]);
    expect(state.mind.ratePerHour).toBe(-30);
    expect(state.mind.lostLastHour).toBeCloseTo(30);
  });

  it('finds when it dropped below its line between steps', () => {
    const state = computeHealth(input({ needs: [need('social', 40, at(10.2))] }), at(13));
    expect(state.mind.low[0].since).toBeCloseTo(at(11.2), -1);
    expect(state.log.find(entry => entry.kind === 'needLow')?.ts).toBeCloseTo(at(11.2), -1);
  });

  it('adds up across needs and hits both bars for a need set to both', () => {
    const needs = [need('fun', 29, at(8)), need('hygiene', 29, at(8), { bars: ['mind', 'body'] })];
    const state = computeHealth(input({ rates: noCalm, needs }), at(9));
    expect(state.mind.hp).toBeCloseTo(980);
    expect(state.body.hp).toBeCloseTo(990);
  });

  it('does no damage while asleep, paused or unknown', () => {
    const asleep = computeHealth(
      input({ rates: noCalm, needs: [need('fun', 0, at(0))], sleeps: [sleep(at(0), 8)] }),
      at(8),
    );
    expect(asleep.mind.hp).toBe(1000);
    const paused = [{ start: at(8), end: Number.POSITIVE_INFINITY }];
    const pausedState = computeHealth(input({ needs: [need('fun', 5, at(8), { paused })] }), at(20));
    expect(pausedState.mind.hp).toBe(1000);
    expect(pausedState.mind.low).toEqual([]);
    // Four days after the last entry the level is unknown, so it stops hurting.
    const old = computeHealth(input({ needs: [need('fun', 0, at(0, -10))] }), at(12));
    expect(old.mind.low).toEqual([]);
    expect(old.mind.ratePerHour).toBeGreaterThan(0);
  });

  it('stops hurting once refilled and says so in the log', () => {
    const track = need('fun', 10, at(8));
    const refilled = {
      ...track,
      events: [...track.events, { ts: at(9), kind: 'add' as const, amount: 80, behaviorId: 'b', logId: 'x' }],
    };
    const state = computeHealth(input({ needs: [refilled] }), at(10));
    expect(state.mind.low).toEqual([]);
    expect(state.log.map(entry => entry.kind)).toEqual(['needBack', 'needLow']);
  });

  it('uses the average of tidiness spots', () => {
    const spots = [
      { weight: 1, emptyHours: 10, events: [{ ts: at(8), level: 20 }] },
      { weight: 1, emptyHours: 10, events: [{ ts: at(8), level: 30 }] },
    ];
    const tidiness = { id: 'tidiness', bars: ['mind' as const], cravingLine: 30, nudgeLine: 15, paused: [], spots };
    const state = computeHealth(input({ rates: noCalm, needs: [tidiness] }), at(9));
    expect(state.mind.hp).toBeCloseTo(990);
  });
});

describe('sleep', () => {
  it('drains both bars by the hours short until a nap makes up for them', () => {
    // 5 of 8 h: 12 HP an hour from 6:00; a 3 h nap would be a sleep, so 2 h leaves 1 h short.
    const sleeps = [sleep(at(1), 5), sleep(at(14), 2)];
    const before = computeHealth(input({ sleeps }), at(14));
    expect(before.shortHours).toBeCloseTo(3);
    expect(before.mind.hp).toBeCloseTo(1000 - 8 * 12);
    const after = computeHealth(input({ sleeps }), at(17));
    expect(after.shortHours).toBeCloseTo(1);
    expect(after.mind.hp).toBeCloseTo(1000 - 96 + 50 - 4);
    expect(after.mind.ratePerHour).toBe(-4);
  });

  it('heals 25 an hour, but not past the sleep target', () => {
    const needs = [need('fun', 0, at(0, -1), { bars: ['mind', 'body'] })];
    const rates = noCalm;
    const hurt = computeHealth(input({ rates, needs, sleeps: [sleep(at(20, -1), 10)] }), at(6));
    const start = 1000 - 20 * 30;
    expect(hurt.mind.hp).toBeCloseTo(start + 200);
  });

  const shortAt = (sleeps: AdenosineSleep[], ts: number) => computeHealth(input({ sleeps }), ts).shortHours;

  it('counts only last night, however short the nights before were', () => {
    const sleeps = [sleep(at(1, -3), 3), sleep(at(1, -2), 4), sleep(at(1, -1), 5), sleep(at(1), 6)];
    expect(shortAt(sleeps, at(12, -2))).toBeCloseTo(4);
    expect(shortAt(sleeps, at(12, -1))).toBeCloseTo(3);
    expect(shortAt(sleeps, at(12))).toBeCloseTo(2);
    // A night at the target clears it, with nothing left to sleep off, and calm hours heal again.
    const rested = computeHealth(input({ sleeps: [sleep(at(0, -1), 4), sleep(at(0), 8)] }), at(12));
    expect(rested.shortHours).toBe(0);
    expect(rested.mind.ratePerHour).toBe(DEFAULT_HEALTH_RATES.calmPerHour);
    // Sleeping in doesn't bank hours for the next night.
    expect(shortAt([sleep(at(0, -1), 11), sleep(at(1), 5)], at(12))).toBeCloseTo(3);
  });

  it('counts at most the hours set for one night', () => {
    const rates = { ...DEFAULT_HEALTH_RATES, debtMaxHours: 2 };
    expect(computeHealth(input({ rates, sleeps: [sleep(at(0), 5)] }), at(12)).shortHours).toBe(2);
  });

  it('a second long sleep in a day makes up for the night', () => {
    expect(shortAt([sleep(at(1), 6), sleep(at(14), 3.5)], at(13))).toBeCloseTo(2);
    expect(shortAt([sleep(at(1), 6), sleep(at(14), 3.5)], at(18))).toBe(0);
    // A night broken in two by 1.5 h awake.
    expect(shortAt([sleep(at(23, -1), 4), sleep(at(4.5), 4)], at(9))).toBe(0);
    // The next night is a new day again.
    expect(shortAt([sleep(at(1, -1), 6), sleep(at(14, -1), 3.5), sleep(at(1), 5)], at(8))).toBeCloseTo(3);
  });

  it('a night under 3 h costs what it was short', () => {
    const good = sleep(at(23, -2), 8);
    expect(shortAt([good, sleep(at(1), 2.5)], at(12))).toBeCloseTo(5.5);
    expect(shortAt([good, sleep(at(1), 4)], at(12))).toBeCloseTo(4);
    // Both halves count when the second one makes it a night.
    expect(shortAt([good, sleep(at(23, -1), 2.5), sleep(at(3.5), 3.5)], at(12))).toBeCloseTo(2);
    // Also when the first half came after a day that was short itself.
    const halves = [sleep(at(2, -1), 5), sleep(at(23, -1), 2.5), sleep(at(3.5), 3.5)];
    expect(shortAt(halves, at(12))).toBeCloseTo(2);
    // An evening nap long before bed belongs to the day before.
    expect(shortAt([good, sleep(at(18, -1), 1.5), sleep(at(1), 5)], at(12))).toBeCloseTo(3);
    // So does an afternoon nap.
    expect(shortAt([good, sleep(at(14, -1), 2)], at(12))).toBe(8);
  });

  it('a night without sleep costs the whole target until it is slept off', () => {
    const good = sleep(at(23, -2), 8);
    expect(shortAt([good], at(6.5))).toBe(0);
    expect(shortAt([good], at(8))).toBe(8);
    expect(shortAt([good, sleep(at(9), 6)], at(16))).toBeCloseTo(2);
    expect(shortAt([good, sleep(at(9), 8)], at(18))).toBe(0);
    // A second night without sleep costs the same again, and one good night ends it.
    expect(shortAt([good], at(6.5, 1))).toBe(8);
    expect(shortAt([good, sleep(at(23), 8)], at(9, 1))).toBe(0);
  });

  it('forgets a short night when sleep stops being logged', () => {
    expect(computeHealth(input({ sleeps: [sleep(at(0, -4), 4)] }), at(12)).shortHours).toBe(0);
  });
});

describe('workouts', () => {
  const hurtBody = need('thirst', 0, at(0, -2), { bars: ['body'] });

  it('costs Body 2 a minute up to 120, and waits for the night', () => {
    const state = computeHealth(input({ rates: noCalm, workouts: [workout(at(17), 40)] }), at(18));
    expect(state.body.hp).toBeCloseTo(920);
    expect(state.mind.hp).toBe(1000);
    expect(state.pending).toEqual({ cost: 80, name: 'Push day', minutes: 40, count: 1 });
    const long = computeHealth(input({ rates: noCalm, workouts: [workout(at(15), 90)] }), at(18));
    expect(long.body.hp).toBeCloseTo(880);
  });

  it('pays back by how the night went, and naps pay nothing back', () => {
    const run = (hours: number) =>
      computeHealth(
        input({
          rates: { ...noCalm, asleepPerHour: 0, debtPerHour: 0 },
          needs: [hurtBody],
          workouts: [workout(at(17, -1), 40)],
          sleeps: [sleep(at(0), hours)],
        }),
        at(10),
      ).body.causes.find(cause => cause.kind === 'payback')?.amount;
    expect(run(8)).toBeCloseTo(120);
    expect(run(7.5)).toBeCloseTo(80);
    expect(run(5)).toBeCloseTo(40);
    const napped = computeHealth(input({ workouts: [workout(at(9), 40)], sleeps: [sleep(at(12), 2)] }), at(15));
    expect(napped.pending?.cost).toBe(80);
  });

  it('treats Cardio the same, without counting workout minutes twice', () => {
    const state = computeHealth(
      input({ rates: noCalm, workouts: [workout(at(9), 30)], azmByDay: { '2026-12-23': 50 } }),
      at(12),
    );
    expect(state.body.hp).toBeCloseTo(1000 - 60 - 40);
    expect(state.pending?.count).toBe(2);
    expect(state.body.causes.map(cause => cause.kind).sort()).toEqual(['cardio', 'workout']);
  });

  it('rounds the payback check to the minute', () => {
    expect(getPaybackPct(7.995, 8, DEFAULT_HEALTH_RATES)).toBe(150);
    expect(getPaybackPct(7, 8, DEFAULT_HEALTH_RATES)).toBe(100);
    expect(getPaybackPct(6.9, 8, DEFAULT_HEALTH_RATES)).toBe(50);
  });
});

describe('sunlight', () => {
  it('heals both bars a point a minute, up to 45 a day', () => {
    const needs = [need('fun', 0, at(0), { bars: ['mind', 'body'] })];
    const base = computeHealth(input({ rates: noCalm, needs }), at(12));
    const sunny = (minutes: number) =>
      computeHealth(
        input({ rates: noCalm, needs, sunlight: [{ start: at(9), end: at(9) + minutes * M, day: DAY }] }),
        at(12),
      );
    expect(sunny(20).body.hp - base.body.hp).toBeCloseTo(20);
    expect(sunny(90).mind.hp - base.mind.hp).toBeCloseTo(45);
  });
});

describe('the replay', () => {
  it('starts full at the first entry ever and has a month of points on day one', () => {
    const needs = [need('fun', 100, at(0, -60))];
    const state = computeHealth(input({ needs, sleeps: [sleep(at(0), 8)] }), at(12));
    expect(state.startedAt).toBe(at(0, -60));
    expect(state.points[0].ts).toBeLessThanOrEqual(at(13, -31));
    expect(state.points[state.points.length - 1].ts).toBe(at(12));
  });

  it('is full with nothing logged', () => {
    const state = computeHealth(input(), at(12));
    expect(state).toMatchObject({ startedAt: undefined, points: [], mind: { hp: 1000 }, body: { hp: 1000 } });
  });

  it("makes today's causes add up to today's change, also when a bar is full", () => {
    const state = computeHealth(
      input({
        needs: [need('fun', 60, at(6, -1)), need('social', 45, at(9))],
        sleeps: [sleep(at(23, -1), 7)],
        workouts: [workout(at(17, -1), 45)],
        sunlight: [{ start: at(8), end: at(8.5), day: DAY }],
      }),
      at(15),
    );
    for (const bar of [state.mind, state.body]) {
      const sum = bar.causes.reduce((total, cause) => total + cause.amount, 0);
      expect(Math.abs(sum - bar.todayChange)).toBeLessThan(1);
    }
  });

  it("doesn't let give-ins move health, only marks them", () => {
    const giveIns = [{ ts: at(9), name: 'Marvel Rivals' }];
    const sleeps = [sleep(at(0), 8)];
    const state = computeHealth(input({ giveIns, sleeps }), at(12));
    expect(state.mind.hp).toBe(computeHealth(input({ sleeps }), at(12)).mind.hp);
    expect(state.marks.giveIns).toEqual([at(9)]);
    expect(state.log.some(entry => entry.kind === 'gaveIn')).toBe(true);
  });
});

describe('checkpoints', () => {
  const base = input({
    needs: [need('fun', 100, at(0, -40)), need('hygiene', 60, at(9, -3), { bars: ['mind', 'body'] })],
    sleeps: Array.from({ length: 40 }, (_, i) => sleep(at(0.5, i - 39), 6 + (i % 4))),
    workouts: [workout(at(17, -5), 45), workout(at(17, -3), 30), workout(at(9), 20)],
    sunlight: [{ start: at(8, -4), end: at(8.5, -4), day: at(0, -4) }],
  });
  const run = (value: HealthInput, now: number, from?: HealthReplay['checkpoint']) => {
    const replay = new HealthReplay(value, now, from);
    let steps = 0;
    for (; !replay.done; steps++) replay.advance(1);
    return { replay, steps, state: replay.getState() };
  };
  const first = run(base, at(12));

  it('carries on from two days back with the same result', () => {
    const next = run(base, at(12.5), first.replay.checkpoint);
    expect(next.steps).toBeLessThan(200);
    expect(next.state).toEqual(computeHealth(base, at(12.5)));
    // And again from the same checkpoint: a run doesn't change it.
    expect(run(base, at(13), first.replay.checkpoint).state).toEqual(computeHealth(base, at(13)));
  });

  it('picks up a new log without starting over', () => {
    const added = { ...base, workouts: [...base.workouts, workout(at(11), 30)] };
    const next = run(added, at(12.5), first.replay.checkpoint);
    expect(next.steps).toBeLessThan(200);
    expect(next.state).toEqual(computeHealth(added, at(12.5)));
  });

  it('starts over when an old log or a rate changed', () => {
    const edited = { ...base, workouts: [workout(at(17, -5), 60), ...base.workouts.slice(1)] };
    const next = run(edited, at(12.5), first.replay.checkpoint);
    expect(next.steps).toBeGreaterThan(1000);
    expect(next.state).toEqual(computeHealth(edited, at(12.5)));
    const retuned = { ...base, rates: { ...DEFAULT_HEALTH_RATES, debtPerHour: 5 } };
    expect(run(retuned, at(12.5), first.replay.checkpoint).state).toEqual(computeHealth(retuned, at(12.5)));
  });
});

describe('inputs', () => {
  const behavior = (id: string, patch: object) => ({ id, name: id, type: 'desirable', logs: [], ...patch }) as never;
  const gym = { id: 'gym', name: 'Gym', emoji: '', muscles: [] };

  it('counts behaviours with Muscles worked on, by themselves or their category', () => {
    expect(isWorkoutBehavior({ categoryId: 'gym' }, [gym])).toBe(true);
    expect(isWorkoutBehavior({ categoryId: 'gym', muscles: false }, [gym])).toBe(false);
    expect(isWorkoutBehavior({ muscles: ['chest'] }, [])).toBe(true);
    expect(isWorkoutBehavior({ categoryId: 'other' }, [gym])).toBe(false);
  });

  it('joins sets logged close together into one workout', () => {
    const behaviors = [
      behavior('Bench', {
        categoryId: 'gym',
        logs: [
          { id: 'a', timestamp: at(17) },
          { id: 'c', timestamp: at(17.4) },
        ],
      }),
      behavior('Row', { categoryId: 'gym', logs: [{ id: 'b', timestamp: at(17.2), endTimestamp: at(17.25) }] }),
      behavior('Run', { muscles: ['quads'], logs: [{ id: 'd', timestamp: at(20) }] }),
      behavior('Read', { logs: [{ id: 'e', timestamp: at(17.3) }] }),
    ];
    const workouts = getHealthWorkouts(behaviors, [gym]);
    expect(workouts.map(({ name, minutes }) => [name, Math.round(minutes)])).toEqual([
      ['Gym', 24],
      ['Run', 2],
    ]);
  });

  it('maps needs to bars, with your own needs on Mind', () => {
    expect(getNeedHealthTarget({}, 'hygiene')).toBe('both');
    expect(getNeedHealthTarget({}, 'custom:1')).toBe('mind');
    expect(getNeedHealthTarget({ thirst: 'off' }, 'thirst')).toBe('off');
    expect(getNextHealthTarget('off')).toBe('mind');
  });
});

it('replays two years quickly', () => {
  const days = 730;
  const needs = Array.from({ length: 12 }, (_, n) => {
    const events = Array.from({ length: days * 3 }, (_, i) => ({
      ts: at(8 + (i % 3) * 5 + n / 7, -days + Math.floor(i / 3)),
      kind: 'add' as const,
      amount: 40,
      behaviorId: 'b',
      logId: `${n}-${i}`,
    }));
    return { ...need(`n${n}`, 50, at(0, -days)), events };
  });
  const sleeps = Array.from({ length: days }, (_, i) => sleep(at(0, -days + i), 7));
  const started = performance.now();
  const state = computeHealth(input({ needs, sleeps }), at(12));
  const ms = performance.now() - started;
  expect(state.points.length).toBeGreaterThan(700);
  if (process.env.HEALTH_BENCH) process.stdout.write(`BENCH ${Math.round(ms)} ms\n`);
  expect(ms).toBeLessThan(3000);
});
