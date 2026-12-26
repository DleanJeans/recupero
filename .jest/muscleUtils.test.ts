import type { BehaviorEntry, Category, Muscle } from '../src/types/behavior';
import { BUILT_IN_MEASUREMENTS } from '../src/utils/measurement-utils';
import {
  describeEarlyWarning,
  describeHeldMeasurements,
  describeSummary,
  formatMuscles,
  formatTimeLeft,
  getBehaviorMusclesMode,
  getEarlyIds,
  getLastSet,
  getReadiness,
  hasMuscleTracking,
  type RecoveryContext,
  recheckEarly,
  resolveBehaviorMuscles,
  summarizeReadiness,
  toggleMuscle,
} from '../src/utils/muscle-utils';

const HOUR = 60 * 60 * 1000;
const NOW = new Date(2026, 11, 19, 20, 41).getTime();
const def = (id: string) => BUILT_IN_MEASUREMENTS.find(item => item.id === id)!;

function behavior(
  id: string,
  muscles: BehaviorEntry['muscles'],
  logTimes: number[],
  categoryId?: string,
): RecoveryContext['behaviors'][number] {
  return {
    id,
    name: id,
    muscles,
    categoryId,
    logs: logTimes.map((timestamp, i) => ({ id: `${id}-${i}`, timestamp })),
  };
}

function ctx(
  behaviors: RecoveryContext['behaviors'],
  extra: Partial<RecoveryContext> = {},
  categories: Pick<Category, 'id' | 'muscles'>[] = [],
): RecoveryContext {
  return { behaviors, categories, muscleOverrides: {}, waitHours: {}, defaultHours: 48, ...extra };
}

describe('resolveBehaviorMuscles', () => {
  const categories = [{ id: 'workout', muscles: ['quads'] as Muscle[] }];
  it('uses own muscles, none, or the category default', () => {
    expect(resolveBehaviorMuscles({ muscles: ['chest'], categoryId: 'workout' }, categories)).toEqual(['chest']);
    expect(resolveBehaviorMuscles({ muscles: false, categoryId: 'workout' }, categories)).toEqual([]);
    expect(resolveBehaviorMuscles({ muscles: undefined, categoryId: 'workout' }, categories)).toEqual(['quads']);
    expect(resolveBehaviorMuscles({ muscles: undefined, categoryId: 'other' }, categories)).toEqual([]);
  });
  it('names the behavior form mode', () => {
    expect(getBehaviorMusclesMode(undefined)).toBe('inherit');
    expect(getBehaviorMusclesMode(false)).toBe('off');
    expect(getBehaviorMusclesMode(['abs'])).toBe('own');
  });
});

describe('getReadiness', () => {
  const pushUps = behavior('Push-ups', ['chest', 'shoulders', 'triceps'], [NOW - 25.5 * HOUR]);
  const squats = behavior('Pistol squats', ['quads', 'glutes', 'hamstrings'], [NOW - 11.5 * HOUR]);
  const pullUps = behavior('Archer pull-ups', ['back', 'biceps', 'forearms'], [NOW - 80 * HOUR]);
  const c = ctx([pushUps, squats, pullUps]);

  it('holds back a measurement until its muscles have rested the wait', () => {
    const arm = getReadiness(def('arm-flexed'), c, NOW);
    expect(arm.ready).toBe(false);
    expect(arm.lastSet?.behaviorName).toBe('Push-ups');
    expect(arm.lastSet?.muscle).toBe('triceps');
    expect(arm.readyAt).toBe(NOW - 25.5 * HOUR + 48 * HOUR);
  });

  it('is ready when nothing trained it recently, and never tracked without muscles', () => {
    expect(getReadiness(def('calf'), c, NOW)).toEqual({ tracked: true, ready: true });
    expect(getReadiness(def('waist'), c, NOW).ready).toBe(true);
    expect(getReadiness(def('weight'), c, NOW)).toEqual({ tracked: false, ready: true });
    expect(getReadiness(def('neck'), c, NOW).tracked).toBe(false);
  });

  it('uses a measurement’s own wait and muscle overrides', () => {
    expect(getReadiness(def('arm-flexed'), ctx(c.behaviors, { waitHours: { 'arm-flexed': 24 } }), NOW).ready).toBe(
      true,
    );
    const onlyBiceps = ctx(c.behaviors, { muscleOverrides: { 'arm-flexed': ['biceps'] } });
    expect(getReadiness(def('arm-flexed'), onlyBiceps, NOW).ready).toBe(true);
  });

  it('ignores sets after the time asked about', () => {
    expect(getLastSet(['quads'], c, NOW - 12 * HOUR)).toBeUndefined();
  });

  it('counts the end of a timed log', () => {
    const timed = {
      ...behavior('Run', ['calves'], []),
      logs: [{ id: 'l', timestamp: NOW - 49 * HOUR, endTimestamp: NOW - 47 * HOUR }],
    };
    expect(getReadiness(def('calf'), ctx([timed]), NOW).ready).toBe(false);
  });

  it('follows the category default', () => {
    const inherit = behavior('Lunges', undefined, [NOW - HOUR], 'legs');
    const withCat = ctx([inherit], {}, [{ id: 'legs', muscles: ['quads'] }]);
    expect(getReadiness(def('thigh'), withCat, NOW).ready).toBe(false);
    expect(hasMuscleTracking(withCat)).toBe(true);
    expect(hasMuscleTracking(ctx([behavior('Walk', false, [NOW])]))).toBe(false);
  });

  it('lists early readings and summarizes', () => {
    const defs = BUILT_IN_MEASUREMENTS;
    expect(getEarlyIds(['weight', 'arm-flexed', 'waist', 'thigh'], defs, c, NOW)).toEqual(['arm-flexed', 'thigh']);
    const tape = ['arm-flexed', 'chest', 'shoulders', 'waist', 'thigh', 'calf'].map(def);
    const summary = summarizeReadiness(tape, c, NOW);
    expect(summary).toEqual({ tracked: 6, readyNow: 2, allReadyAt: NOW - 11.5 * HOUR + 48 * HOUR });
    expect(describeSummary(summary, NOW, true).title).toBe('2 of 6 ready now');
    expect(describeSummary({ tracked: 6, readyNow: 6 }, NOW).title).toBe('All 6 ready to measure');
  });
});

describe('labels', () => {
  it('formats muscles in picker order and toggles them', () => {
    expect(formatMuscles(['triceps', 'biceps'])).toBe('Biceps, Triceps');
    expect(formatMuscles([])).toBe('None');
    expect(toggleMuscle(['triceps'], 'chest')).toEqual(['chest', 'triceps']);
    expect(toggleMuscle(['chest', 'triceps'], 'chest')).toEqual(['triceps']);
  });
  it('formats time left', () => {
    expect(formatTimeLeft(20 * 60 * 1000)).toBe('20 min');
    expect(formatTimeLeft(21.2 * HOUR)).toBe('22 h');
    expect(formatTimeLeft(80 * HOUR)).toBe('4 d');
  });
  it('names the measurements a set holds back', () => {
    const tape = ['arm-flexed', 'chest', 'shoulders', 'waist'].map(def);
    expect(describeHeldMeasurements(['chest', 'shoulders', 'triceps'], tape, {})).toBe('Arm, Chest and Shoulders');
    expect(describeHeldMeasurements(['calves'], tape, {})).toBeUndefined();
  });
  it('warns about early readings', () => {
    const readiness = getReadiness(def('arm-flexed'), ctx([behavior('Push-ups', ['triceps'], [NOW - 26 * HOUR])]), NOW);
    expect(describeEarlyWarning([{ name: 'Arm, flexed', readiness }], NOW)).toMatch(
      /^You trained triceps 26 hours ago \(Push-ups\), so this arm reading may run high/,
    );
    expect(describeEarlyWarning([], NOW)).toBeUndefined();
  });
});

describe('leftover review fixes', () => {
  const sided = (side: 'l' | 'r') => ({ ...def('arm-flexed'), id: `arm-flexed:${side}`, baseId: 'arm-flexed' });

  it('counts left and right as one body part', () => {
    const summary = summarizeReadiness(
      [sided('l'), sided('r')],
      ctx([behavior('Curl', ['biceps'], [NOW - HOUR])]),
      NOW,
    );
    expect(summary).toMatchObject({ tracked: 1, readyNow: 0 });
  });

  it('names a body part once in the early warning', () => {
    const readiness = getReadiness(sided('l'), ctx([behavior('Curl', ['biceps'], [NOW - HOUR])]), NOW);
    const text = describeEarlyWarning(
      [
        { name: 'Arm, left', readiness },
        { name: 'Arm, right', readiness },
      ],
      NOW,
    );
    expect(text).toContain('this arm reading');
    expect(text).not.toContain('Arm and Arm');
  });

  it('counts a workout still under way at the reading', () => {
    const running = behavior('Curl', ['biceps'], []);
    const logs = [{ id: 'x', timestamp: NOW - HOUR, endTimestamp: NOW + HOUR }];
    expect(getReadiness(def('arm-flexed'), ctx([{ ...running, logs }]), NOW).ready).toBe(false);
  });

  it('re-checks early marks when a workout is added or deleted later', () => {
    const entries = [{ id: 'e', ts: NOW, values: { 'arm-flexed': 33 } }];
    const none = [behavior('Curl', ['biceps'], [])];
    const one = [behavior('Curl', ['biceps'], [NOW - 3 * HOUR])];
    const added = recheckEarly(entries, BUILT_IN_MEASUREMENTS, none, ctx(one));
    expect(added[0]).toMatchObject({ early: ['arm-flexed'] });
    const removed = recheckEarly(added, BUILT_IN_MEASUREMENTS, one, ctx(none));
    expect(removed[0]).not.toHaveProperty('early');
  });

  it('leaves old marks alone when the change is unrelated', () => {
    const entries = [{ id: 'e', ts: NOW, values: { 'arm-flexed': 33 }, early: ['arm-flexed'] }];
    const squat = behavior('Squat', ['quads'], [NOW - HOUR]);
    expect(recheckEarly(entries, BUILT_IN_MEASUREMENTS, [], ctx([squat]))).toBe(entries);
  });
});
