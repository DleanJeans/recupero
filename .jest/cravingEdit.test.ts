jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined), removeItem: jest.fn() },
}));
jest.mock('uuid', () => ({ v4: () => 'id' }));

import { useCravingsStore } from '../src/store/cravings-store';
import type { CravingLog } from '../src/types/craving';
import {
  getCravingAutoEnds,
  getCravingOutcomeChoices,
  getCravingTimeError,
  getFirstLogAtOrAfter,
  shouldOfferLogOnOutcomeChange,
} from '../src/utils/craving-utils';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../src/utils/date-time-input-utils';

const craving = (overrides: Partial<CravingLog> = {}): CravingLog => ({
  id: 'c',
  behaviorId: 'walk',
  startedAt: 1_000,
  rideMs: 600_000,
  ratings: [],
  outcome: 'resisted',
  endedAt: 200_000,
  ...overrides,
});

describe('editing a craving', () => {
  it('fixes a mis-tapped outcome and its times', () => {
    useCravingsStore.setState({ cravings: [craving()] });
    useCravingsStore.getState().updateCraving('c', { outcome: 'gaveIn', startedAt: 500, endedAt: 300_000 });
    expect(useCravingsStore.getState().cravings[0]).toMatchObject({
      outcome: 'gaveIn',
      startedAt: 500,
      endedAt: 300_000,
    });
  });

  it('moves the start of a craving still being ridden out', () => {
    useCravingsStore.setState({ cravings: [craving({ outcome: undefined, endedAt: undefined })] });
    useCravingsStore.getState().updateCraving('c', { startedAt: 100 });
    const [edited] = useCravingsStore.getState().cravings;
    expect(edited.startedAt).toBe(100);
    expect(edited.outcome).toBeUndefined();
  });

  it('drops the redirect when a redirected craving becomes another outcome', () => {
    useCravingsStore.setState({ cravings: [craving({ outcome: 'redirected', redirectBehaviorId: 'stretch' })] });
    useCravingsStore.getState().updateCraving('c', { outcome: 'resisted' });
    expect(useCravingsStore.getState().cravings[0].redirectBehaviorId).toBeUndefined();
  });

  it('checks the edited times', () => {
    expect(getCravingTimeError(100, 200, 1_000)).toBeUndefined();
    expect(getCravingTimeError(300, 200, 1_000)).toBe('End must be after start.');
    expect(getCravingTimeError(100, 2_000, 1_000)).toBe('End can’t be in the future.');
    expect(getCravingTimeError(2_000, undefined, 1_000)).toBe('Start can’t be in the future.');
    expect(getCravingTimeError(100, undefined, 1_000)).toBeUndefined();
  });

  it('offers outcomes in the behaviour’s own words, redirected only when it was', () => {
    expect(getCravingOutcomeChoices(craving(), 'desirable').map(c => c.label)).toEqual(['Let it pass', 'Did it']);
    expect(getCravingOutcomeChoices(craving(), 'undesirable').map(c => c.label)).toEqual(['Rode it out', 'Gave in']);
    expect(
      getCravingOutcomeChoices(craving({ redirectBehaviorId: 'x', outcome: 'redirected' }), 'undesirable').map(
        c => c.outcome,
      ),
    ).toEqual(['resisted', 'redirected', 'gaveIn']);
  });

  it('offers to log the behaviour only when switching to did it / gave in', () => {
    expect(shouldOfferLogOnOutcomeChange('resisted', 'gaveIn')).toBe(true);
    expect(shouldOfferLogOnOutcomeChange('redirected', 'gaveIn')).toBe(true);
    expect(shouldOfferLogOnOutcomeChange('gaveIn', 'gaveIn')).toBe(false);
    expect(shouldOfferLogOnOutcomeChange('gaveIn', 'resisted')).toBe(false);
  });
});

describe('ending a craving at the next log', () => {
  const behavior = (id: string, stamps: number[]) =>
    ({
      id,
      name: id,
      type: 'undesirable',
      lastTimestamp: null,
      metadata: {},
      logs: stamps.map(timestamp => ({ timestamp })),
    }) as never;

  it('finds the first log at or after the start', () => {
    expect(getFirstLogAtOrAfter([{ timestamp: 50 }, { timestamp: 900 }, { timestamp: 400 }], 100)).toBe(400);
    expect(getFirstLogAtOrAfter([{ timestamp: 50 }], 100)).toBeUndefined();
  });

  it('ends only running cravings whose behaviour was logged since they started', () => {
    const cravings = [
      craving({ id: 'running', behaviorId: 'deadlock', startedAt: 1_000, outcome: undefined, endedAt: undefined }),
      craving({ id: 'quiet', behaviorId: 'walk', startedAt: 1_000, outcome: undefined, endedAt: undefined }),
      craving({ id: 'ended', behaviorId: 'deadlock', startedAt: 1_000 }),
    ];
    const behaviors = [behavior('deadlock', [500, 5_000, 9_000]), behavior('walk', [200])];
    expect(getCravingAutoEnds(cravings, behaviors)).toEqual([{ id: 'running', endedAt: 5_000 }]);
  });
});

describe('web date-time input', () => {
  it('round-trips a local date and time', () => {
    const ts = new Date(2026, 11, 11, 21, 41).getTime();
    expect(toDateTimeLocalValue(ts)).toBe('2026-12-11T21:41');
    expect(fromDateTimeLocalValue('2026-12-11T21:41')).toBe(ts);
    expect(fromDateTimeLocalValue('')).toBeUndefined();
  });
});
