import type { MeasurementEntry } from '../src/types/measurement';
import {
  BUILT_IN_MEASUREMENTS,
  changeSince,
  cleanValues,
  DEFAULT_SPLIT_IDS,
  formatChange,
  formatMeasuredAgo,
  formatMeasurement,
  fromDisplay,
  getBothSidesDefs,
  getEnabledDefs,
  getLatestWeightKg,
  getMeasurementDefs,
  getSeries,
  groupTapeRows,
  groupTapeSections,
  isTowardGoal,
  parseMeasurementInput,
  ratePerWeek,
  stepWeight,
  toDisplay,
  WEIGHT_ID,
  weeklyAverageAt,
} from '../src/utils/measurement-utils';

const DAY = 24 * 60 * 60 * 1000;
const T0 = new Date(2026, 9, 1, 7, 0).getTime();
const entry = (day: number, values: Record<string, number>): MeasurementEntry => ({
  id: `e${day}`,
  ts: T0 + day * DAY,
  values,
});

describe('measurement series', () => {
  const entries = [
    entry(2, { weight: 58.4, 'arm-flexed': 31 }),
    entry(0, { weight: 58.0 }),
    entry(1, { waist: 74 }),
    entry(14, { weight: 59.0, 'arm-flexed': 32 }),
  ];

  it('picks one measurement, oldest first, skipping entries without it', () => {
    expect(getSeries(entries, WEIGHT_ID).map(p => p.value)).toEqual([58.0, 58.4, 59.0]);
    expect(getSeries(entries, 'waist')).toHaveLength(1);
  });

  it('finds the newest weigh-in', () => {
    expect(getLatestWeightKg(entries)).toBe(59.0);
    expect(getLatestWeightKg([entry(0, { waist: 70 })])).toBeUndefined();
  });

  it('averages the 7 days up to a time', () => {
    const series = getSeries(entries, WEIGHT_ID);
    expect(weeklyAverageAt(series, T0 + 2 * DAY)).toBeCloseTo(58.2);
    expect(weeklyAverageAt(series, T0 + 14 * DAY)).toBe(59.0);
    expect(weeklyAverageAt(series, T0 - DAY)).toBeUndefined();
  });

  it('measures change from the last value before the range', () => {
    const arm = getSeries(entries, 'arm-flexed');
    expect(changeSince(arm, T0 + 10 * DAY)).toBe(1);
    expect(changeSince(arm, T0)).toBe(1);
    expect(changeSince(getSeries(entries, 'waist'), T0)).toBeUndefined();
  });

  it('gives a per-week rate of the weekly average', () => {
    const series = getSeries(
      Array.from({ length: 29 }, (_, day) => entry(day, { weight: 58 + day * 0.05 })),
      WEIGHT_ID,
    );
    expect(ratePerWeek(series, T0)).toBeCloseTo(0.35, 5);
    expect(ratePerWeek(series.slice(0, 3), T0)).toBeUndefined();
  });
});

describe('goal direction', () => {
  const weight = BUILT_IN_MEASUREMENTS[0];
  const arm = BUILT_IN_MEASUREMENTS.find(def => def.id === 'arm-flexed')!;
  const waist = BUILT_IN_MEASUREMENTS.find(def => def.id === 'waist')!;

  it('counts weight up as good when gaining and down when losing', () => {
    expect(isTowardGoal(0.5, weight, 'gain')).toBe(true);
    expect(isTowardGoal(-0.5, weight, 'gain')).toBe(false);
    expect(isTowardGoal(-0.5, weight, 'lose')).toBe(true);
    expect(isTowardGoal(0.5, weight, 'keep')).toBeUndefined();
  });

  it('counts muscle growth as good while gaining, and has no opinion on the waist', () => {
    expect(isTowardGoal(1, arm, 'gain')).toBe(true);
    expect(isTowardGoal(1, waist, 'gain')).toBeUndefined();
    expect(isTowardGoal(-1, waist, 'lose')).toBe(true);
  });
});

describe('units and formatting', () => {
  it('converts kg and cm to lb and in and back', () => {
    expect(toDisplay(45.359237, 'kg', 'imperial')).toBeCloseTo(100);
    expect(toDisplay(2.54, 'cm', 'imperial')).toBeCloseTo(1);
    expect(fromDisplay(100, 'kg', 'imperial')).toBeCloseTo(45.359237);
    expect(toDisplay(15, '%', 'imperial')).toBe(15);
  });

  it('formats values and changes', () => {
    expect(formatMeasurement(61, 'kg', 'metric')).toBe('61.0 kg');
    expect(formatChange(0.9, 'kg', 'metric')).toBe('+0.9 kg');
    expect(formatChange(-0.5, 'cm', 'metric')).toBe('−0.5 cm');
    expect(formatChange(0.01, 'cm', 'metric')).toBe('no change');
    expect(formatChange(0.25, 'kg', 'metric', 2)).toBe('+0.25 kg');
  });

  it('says how long ago', () => {
    const now = new Date(2026, 11, 19, 20, 0).getTime();
    expect(formatMeasuredAgo(new Date(2026, 11, 19, 7, 0).getTime(), now)).toBe('today');
    expect(formatMeasuredAgo(new Date(2026, 11, 18, 23, 0).getTime(), now)).toBe('yesterday');
    expect(formatMeasuredAgo(new Date(2026, 11, 10, 7, 0).getTime(), now)).toBe('9 days ago');
  });

  it('steps weight by 0.1 in the shown unit', () => {
    expect(stepWeight(61, 0.1, 'metric')).toBeCloseTo(61.1);
    expect(toDisplay(stepWeight(fromDisplay(134.5, 'kg', 'imperial'), -0.1, 'imperial'), 'kg', 'imperial')).toBeCloseTo(
      134.4,
    );
  });

  it('parses typed numbers, commas too', () => {
    expect(parseMeasurementInput('61,2')).toBe(61.2);
    expect(parseMeasurementInput(' 33 ')).toBe(33);
    expect(parseMeasurementInput('')).toBeUndefined();
    expect(parseMeasurementInput('abc')).toBeUndefined();
    expect(parseMeasurementInput('0')).toBeUndefined();
  });

  it('drops empty values', () => {
    expect(cleanValues({ weight: 61.04, waist: undefined, chest: Number.NaN })).toEqual({ weight: 61.04 });
  });
});

describe('enabled measurements', () => {
  it('keeps list order, never weight, and includes custom ones', () => {
    const custom = [{ id: 'custom-1', name: 'Wrist', unit: 'cm' as const, emoji: '📏' }];
    const ids = getEnabledDefs(['custom-1', 'waist', WEIGHT_ID, 'arm-relaxed'], custom).map(def => def.id);
    expect(ids).toEqual(['arm-relaxed:l', 'arm-relaxed:r', 'waist', 'custom-1']);
  });
});

describe('left and right measurements', () => {
  it('splits only the chosen measurements that can split', () => {
    const ids = getMeasurementDefs([], ['thigh', 'waist']).map(def => def.id);
    expect(ids).toContain('thigh:l');
    expect(ids).toContain('thigh:r');
    expect(ids).not.toContain('thigh');
    expect(ids).toContain('waist');
    expect(ids).not.toContain('waist:l');
  });

  it('keeps a split measurement enabled when its base id is enabled', () => {
    const defs = getEnabledDefs(['thigh', 'waist'], [], ['thigh']);
    expect(defs.map(def => def.id)).toEqual(['waist', 'thigh:l', 'thigh:r']);
    expect(defs[1].baseId).toBe('thigh');
    expect(defs[1].muscles).toEqual(['quads', 'hamstrings', 'glutes']);
  });
});

it('measures limbs left and right by default', () => {
  expect([...DEFAULT_SPLIT_IDS].sort()).toEqual(['arm-flexed', 'arm-relaxed', 'calf', 'forearm', 'thigh']);
});

describe('log sheet rows', () => {
  it('gives each left and right measurement its own row, two others to a row', () => {
    const defs = getEnabledDefs(['arm-flexed', 'chest', 'shoulders', 'waist', 'thigh'], []);
    const rows = groupTapeRows(defs);
    expect(
      rows.map(row => (row.kind === 'sides' ? `sides:${row.name}` : row.defs.map(def => def.id).join('+'))),
    ).toEqual(['sides:Arm, flexed', 'chest+shoulders', 'waist', 'sides:Thigh']);
  });

  it('measures arms and legs left and right with no setting', () => {
    const ids = getEnabledDefs(['calf', 'waist'], []).map(def => def.id);
    expect(ids).toEqual(['waist', 'calf:l', 'calf:r']);
  });

  it('keeps readings saved for both sides at once', () => {
    const defs = getBothSidesDefs(['arm-flexed', 'waist', 'calf:l'], []);
    expect(defs.map(def => def.id)).toEqual(['arm-flexed']);
    expect(defs[0].name).toBe('Arm, flexed, both');
  });
});

describe('log sheet sections', () => {
  it('orders upper body, arm, forearm, lower body, thigh, calf, then the rest', () => {
    const defs = getEnabledDefs(
      ['calf', 'body-fat', 'hips', 'waist', 'neck', 'chest', 'shoulders', 'arm-flexed', 'thigh'],
      [],
    );
    const sections = groupTapeSections(defs);
    expect(sections.map(section => section.title)).toEqual([
      'Upper body',
      'Arm',
      'Lower body',
      'Thigh',
      'Calf',
      'Other',
    ]);
    const ids = (title: string) =>
      sections
        .find(section => section.title === title)!
        .rows.flatMap(row => (row.kind === 'pair' ? row.defs.map(def => def.id) : []));
    expect(ids('Upper body')).toEqual(['neck', 'shoulders', 'chest']);
    expect(ids('Lower body')).toEqual(['waist', 'hips']);
  });

  it('leaves out empty sections', () => {
    expect(groupTapeSections(getEnabledDefs(['waist'], [])).map(section => section.title)).toEqual(['Lower body']);
  });
});
