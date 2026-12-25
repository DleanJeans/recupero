vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}));

import { useCuesStore } from '../src/store/cues-store';

const state = () => useCuesStore.getState();
const moods = () => state().moodLogs.map(({ mood, ts, note }) => ({ mood, ts, note }));
const activity = () => state().activity.map(({ kind, mood, ts }) => ({ kind, mood, ts }));

describe('saveMoodCheckIn', () => {
  beforeEach(() => {
    useCuesStore.setState({
      moodLogs: [{ id: 'old', mood: 'okay', ts: 1 }],
      activity: [
        { id: 'a', kind: 'mood', mood: 'okay', ts: 1 },
        { id: 'b', kind: 'enter', placeId: 'home', ts: 5 },
      ],
      moodLevels: {},
    });
  });

  it('adds a check-in with its activity, and a second mood joins it with the same id kept', () => {
    const [id] = state().saveMoodCheckIn([], { moods: ['good'], ts: 5, note: '  Walked ' });
    const ids = state().saveMoodCheckIn([id], { moods: ['good', 'tired'], ts: 5, note: 'Walked' });
    expect(ids[0]).toBe(id);
    expect(moods().slice(1)).toEqual([
      { mood: 'good', ts: 5, note: 'Walked' },
      { mood: 'tired', ts: 5, note: undefined },
    ]);
    expect(activity().filter(event => event.kind === 'mood')).toHaveLength(3);
  });

  it('moves the logs and their activity to a new time and nothing else', () => {
    const ids = state().saveMoodCheckIn([], { moods: ['good', 'tired'], ts: 5 });
    state().saveMoodCheckIn(ids, { moods: ['tired'], ts: 3, note: 'Nap' });
    expect(moods()).toEqual([
      { mood: 'okay', ts: 1, note: undefined },
      { mood: 'tired', ts: 3, note: 'Nap' },
    ]);
    expect(activity()).toEqual([
      { kind: 'mood', mood: 'okay', ts: 1 },
      { kind: 'enter', mood: undefined, ts: 5 },
      { kind: 'mood', mood: 'tired', ts: 3 },
    ]);
  });

  it('deletes with no moods, and does not bring back a deleted log', () => {
    const ids = state().saveMoodCheckIn([], { moods: ['good'], ts: 5 });
    expect(state().saveMoodCheckIn(ids, { moods: [], ts: 5 })).toEqual([]);
    expect(moods()).toHaveLength(1);
    expect(activity()).toHaveLength(2);
    expect(state().saveMoodCheckIn(ids, { moods: ['good'], ts: 5 })).toEqual([]);
    expect(moods()).toHaveLength(1);
  });

  it('keeps heights per mood', () => {
    state().setMoodLevel('stressed', 1);
    state().setMoodLevel('good', 5);
    expect(state().moodLevels).toEqual({ stressed: 1, good: 5 });
  });
});
