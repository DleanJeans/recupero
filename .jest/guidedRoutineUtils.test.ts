import type { GuidedRoutine, GuidedRunResult } from '../src/types/guided-routine';
import {
  clampWakeMinutes,
  formatCountdown,
  nativeRunConfig,
  parseRunResult,
  parseRunState,
  quickNapTemplate,
  remainingMs,
  routinePlatform,
  routineSummary,
  runLogSpan,
  siteHost,
} from '../src/utils/guided-routine-utils';

const MIN = 60_000;
const nap = (patch: Partial<GuidedRoutine> = {}): GuidedRoutine => ({
  ...quickNapTemplate(),
  id: 'nap',
  createdAt: 0,
  open: { packageName: 'com.audible.application', label: 'Audible', pressPlay: true },
  ...patch,
});
const result = (patch: Partial<GuidedRunResult> = {}): GuidedRunResult => ({
  routineId: 'nap',
  startedAt: 1000,
  endedAt: 1000 + 40 * MIN,
  offStartAt: 1000 + 5 * MIN,
  longestOffMs: 25 * MIN,
  broughtBack: 1,
  outcome: 'done',
  ...patch,
});

describe('guided routines', () => {
  it('logs the longest screen-off stretch', () => {
    expect(runLogSpan(nap(), result())).toEqual({ start: 1000 + 5 * MIN, end: 1000 + 30 * MIN });
  });

  it('logs nothing when the screen never stayed off for a minute', () => {
    expect(runLogSpan(nap(), result({ offStartAt: 0, longestOffMs: 0 }))).toBeNull();
    expect(runLogSpan(nap(), result({ longestOffMs: 20_000 }))).toBeNull();
  });

  it('logs the whole run when the count does not need the screen off', () => {
    const routine = nap({ wake: { ...nap().wake!, screenOffOnly: false } });
    expect(runLogSpan(routine, result())).toEqual({ start: 1000, end: 1000 + 40 * MIN });
  });

  it('hands the native side no alarm when the optional wake step is off', () => {
    const routine = nap({ wake: { ...nap().wake!, optional: true, on: false } });
    const config = JSON.parse(nativeRunConfig(routine));
    expect(config.wakeMinutes).toBe(0);
    expect(config.guardApps.map((a: { label: string }) => a.label)).toEqual(['Instagram', 'YouTube', 'Reddit']);
    expect(config.guardSites).toEqual(['reddit.com']);
    expect(routineSummary(routine)).toBe('Audible, no alarm');
  });

  it("offers the dim clock unless switched off, also with tonight's alarm off", () => {
    const dim = (wake: Partial<NonNullable<GuidedRoutine['wake']>>) =>
      JSON.parse(nativeRunConfig(nap({ wake: { ...nap().wake!, ...wake } }))).dim;
    expect(dim({})).toBe(true);
    expect(dim({ optional: true, on: false })).toBe(true);
    expect(dim({ dimClock: false })).toBe(false);
    expect(dim({ screenOffOnly: false })).toBe(false);
  });

  it('ties a routine with apps to its platform', () => {
    expect(routinePlatform(nap(), 'android')).toBe('android');
    expect(routinePlatform(nap({ platform: 'android' }), 'web')).toBe('android');
    expect(routinePlatform({}, 'android')).toBeUndefined();
  });

  it('counts down only while the screen is off', () => {
    const state = { routineId: 'nap', startedAt: 0, offStartAt: 0, targetMs: 25 * MIN, broughtBack: 0 };
    expect(remainingMs(state, 10 * MIN)).toBe(25 * MIN);
    expect(remainingMs({ ...state, offStartAt: MIN }, 11 * MIN)).toBe(15 * MIN);
    expect(formatCountdown(25 * MIN)).toBe('25:00');
    expect(formatCountdown(65 * MIN)).toBe('1:05:00');
  });

  it('reads what the native side writes and ignores junk', () => {
    expect(parseRunState('')).toBeNull();
    expect(parseRunState('{')).toBeNull();
    expect(parseRunResult(JSON.stringify(result()))).toEqual(result());
    expect(parseRunState(JSON.stringify({ routineId: 'nap', targetMs: 5 }))?.targetMs).toBe(5);
  });

  it('cleans typed websites and minutes', () => {
    expect(siteHost('https://www.Reddit.com/r/all')).toBe('reddit.com');
    expect(siteHost('reddit')).toBe('');
    expect(clampWakeMinutes(0)).toBe(1);
    expect(clampWakeMinutes(5000)).toBe(600);
  });
});
