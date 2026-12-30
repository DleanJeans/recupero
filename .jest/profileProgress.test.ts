import { EMPTY_PERSON } from '../src/store/people-store';
import { getProfileProgress } from '../src/utils/profile-progress';

vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('../src/store/needs-store', () => ({ useNeedsStore: {} }));

describe('profile progress', () => {
  it('starts empty for a new person, default photo included', () => {
    const progress = getProfileProgress(EMPTY_PERSON, false);
    expect(progress.done).toBe(0);
    expect(progress.total).toBe(6);
    expect(progress.missing).toHaveLength(6);
  });

  it('counts each filled detail', () => {
    const filled = {
      emoji: '🐱',
      nicknames: 'Lex',
      phone: '0900 000 001',
      birthday: '05-14',
      preferences: 'Like: iced coffee',
    };
    expect(getProfileProgress(filled, true)).toEqual({ done: 6, total: 6, missing: [] });
    expect(getProfileProgress(filled, false).missing).toEqual(['livesAt']);
    expect(getProfileProgress({ ...filled, preferences: '   ', birthday: 'May' }, true).missing).toEqual([
      'birthday',
      'preferences',
    ]);
  });
});
