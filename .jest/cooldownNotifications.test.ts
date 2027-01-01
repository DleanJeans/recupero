import type { BehaviorEntry } from '../src/types/behavior';
import {
  formatCooldownLength,
  getAwakeTime,
  getUsualSleep,
  isCooldownNotifyOn,
  planCooldownAlerts,
} from '../src/utils/cooldown-notification-utils';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const formatTime = (ts: number) => `${new Date(ts).getHours()}:00`;
const behavior = (id: string, over: Partial<BehaviorEntry> = {}): BehaviorEntry => ({
  id,
  name: id,
  type: 'neutral',
  lastTimestamp: at(23, 18),
  metadata: {},
  logs: [],
  cooldownMinutes: 2 * 24 * 60,
  cooldownType: 'rest',
  cooldownEnabled: true,
  ...over,
});
const night = (day: number) => ({ kind: 'sleep' as const, start: at(day, 23), end: at(day + 1, 7) });
const sleep = { start: 23 * 60, end: 7 * 60 };

describe('cooldown alerts', () => {
  it('notifies for rests but not limits, unless the behavior says otherwise', () => {
    expect(isCooldownNotifyOn(behavior('Gym'))).toBe(true);
    expect(isCooldownNotifyOn(behavior('Tea', { cooldownType: 'limit' }))).toBe(false);
    expect(isCooldownNotifyOn(behavior('Tea', { cooldownType: 'limit', cooldownNotify: true }))).toBe(true);
    expect(isCooldownNotifyOn(behavior('Gym', { cooldownNotify: false }))).toBe(false);
    // Old saves have no type: they are rests.
    expect(isCooldownNotifyOn(behavior('Old', { cooldownType: undefined }))).toBe(true);
  });

  it('plans one alert at the end of a rest, with its buttons', () => {
    const [alert] = planCooldownAlerts([behavior('Gym')], { now: at(24, 12), formatTime });
    expect(alert).toMatchObject({
      id: 'cooldown:Gym',
      at: at(25, 18),
      title: 'Gym is off cooldown',
      body: 'Log it again',
      actions: true,
    });
  });

  it('invites you to log for XP, and keeps the rest wording for workouts', () => {
    const categories = [
      { id: 'sets', name: 'Workout', emoji: 'x', restTimer: { seconds: 90 } },
      { id: 'arms', name: 'Arms', emoji: 'x', muscles: ['biceps' as const] },
    ];
    const content = (over: Partial<BehaviorEntry>) =>
      planCooldownAlerts([behavior('Push-ups', over)], { now: at(24, 12), categories, formatTime })[0];
    expect(content({ xpEnabled: true })).toMatchObject({
      title: 'Push-ups is off cooldown',
      body: 'Log it again for XP',
    });
    const workout = { title: 'Recovered and ready for Push-ups', body: '2 days of rest done' };
    expect(content({ categoryId: 'sets' })).toMatchObject(workout);
    expect(content({ categoryId: 'arms' })).toMatchObject(workout);
    expect(content({ muscles: ['chest'] })).toMatchObject(workout);
    expect(content({ categoryId: 'arms', muscles: false })).toMatchObject({ title: 'Push-ups is off cooldown' });
  });

  it('gives a limit no buttons', () => {
    const tea = behavior('Bubble tea', { cooldownType: 'limit', cooldownNotify: true });
    const [alert] = planCooldownAlerts([tea], { now: at(24, 12), formatTime });
    expect(alert).toMatchObject({ title: 'Bubble tea limit is over', body: 'You held off for 2 days', actions: false });
  });

  it('skips behaviors that are done, archived, private while hidden, never logged or being timed', () => {
    const alerts = planCooldownAlerts(
      [
        behavior('ended', { lastTimestamp: at(20, 0) }),
        behavior('archived', { archivedAt: 1 }),
        behavior('private', { private: true }),
        behavior('new', { lastTimestamp: null }),
        behavior('running'),
        behavior('off', { cooldownEnabled: false }),
      ],
      { now: at(24, 12), hidePrivate: true, runningIds: new Set(['running']), formatTime },
    );
    expect(alerts).toEqual([]);
  });

  it('groups what ends during the night into one alert at the usual wake-up time', () => {
    const list = [
      behavior('Stretch', { lastTimestamp: at(23, 6) }),
      behavior('Vocal', { lastTimestamp: at(23, 4) }),
      behavior('Gym'),
    ];
    const alerts = planCooldownAlerts(list, { now: at(24, 12), sleep, formatTime });
    expect(alerts).toHaveLength(2);
    expect(alerts[0]).toMatchObject({
      at: at(25, 7),
      title: '2 cooled down while you slept',
      body: 'Vocal · ready 4:00\nStretch · ready 6:00',
      actions: false,
    });
    // Synced at 5 AM: Vocal still waits for the morning, unless the app is open and has shown it already.
    expect(planCooldownAlerts(list, { now: at(25, 5), sleep, active: false, formatTime })[0].data.behaviorIds).toEqual([
      'Vocal',
      'Stretch',
    ]);
    expect(planCooldownAlerts(list, { now: at(25, 5), sleep, active: true, formatTime })[0].data.behaviorIds).toEqual([
      'Stretch',
    ]);
  });

  it('works out usual sleep across midnight and needs a few nights', () => {
    expect(getUsualSleep([night(20), night(21)], at(25, 12))).toBeUndefined();
    const late = { kind: 'sleep' as const, start: at(24, 1), end: at(24, 7) };
    expect(getUsualSleep([night(20), late, night(21), { ...late }], at(25, 12))).toEqual({ start: 0, end: 7 * 60 });
  });

  it('moves only times you are asleep at', () => {
    expect(getAwakeTime(at(24, 23, 30), sleep)).toBe(at(25, 7));
    expect(getAwakeTime(at(25, 3), sleep)).toBe(at(25, 7));
    expect(getAwakeTime(at(25, 7), sleep)).toBe(at(25, 7));
    expect(getAwakeTime(at(25, 3), undefined)).toBe(at(25, 3));
    expect(getAwakeTime(at(25, 3), { start: 60, end: 540 })).toBe(at(25, 9));
  });

  it('writes lengths in the largest whole unit', () => {
    expect([45, 60, 90, 1440, 20160].map(formatCooldownLength)).toEqual([
      '45 min',
      '1 hour',
      '90 min',
      '1 day',
      '2 weeks',
    ]);
  });
});
