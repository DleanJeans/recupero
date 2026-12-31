import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_PERSON, usePeopleStore } from '../src/store/people-store';
import { splitState } from '../src/utils/cloud-sync-records';
import { ME_ID } from '../src/utils/people-map-utils';
import { getSelfEmoji } from '../src/utils/self-utils';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => {}), removeItem: vi.fn(async () => {}) },
}));
vi.mock('../src/store/needs-store', () => ({ useNeedsStore: { getState: () => ({ updateLevel: vi.fn() }) } }));

describe('your own profile', () => {
  beforeEach(() => usePeopleStore.setState({ people: [], selfProfile: [] }));

  it('is saved apart from the people you keep in touch with', () => {
    usePeopleStore.getState().saveSelf({ ...EMPTY_PERSON, name: ' Sam ', preferences: 'Like: tea' });
    const { people, selfProfile } = usePeopleStore.getState();
    expect(people).toEqual([]);
    expect(selfProfile).toMatchObject([{ id: ME_ID, name: 'Sam', preferences: 'Like: tea' }]);
  });

  it('keeps one profile, needing no name', () => {
    usePeopleStore.getState().saveSelf(EMPTY_PERSON);
    const [first] = usePeopleStore.getState().selfProfile;
    usePeopleStore.getState().saveSelf({ ...EMPTY_PERSON, emoji: '🐢' });
    expect(usePeopleStore.getState().selfProfile).toEqual([{ ...first, emoji: '🐢' }]);
  });

  it('syncs as a record of its own, so a contact logged elsewhere cannot overwrite it', () => {
    usePeopleStore.getState().saveSelf(EMPTY_PERSON);
    const { people, contacts, selfProfile } = usePeopleStore.getState();
    const ids = splitState('recupero-people', { people, contacts, selfProfile }, 0).map(record => record.id);
    expect(ids).toContain('recupero-people/selfProfile/me');
  });

  it('shows a plain face until you pick a photo or emoji', () => {
    const self = { ...EMPTY_PERSON, id: ME_ID, createdAt: 0 };
    expect(getSelfEmoji(undefined)).toBe('🙂');
    expect(getSelfEmoji(self)).toBe('🙂');
    expect(getSelfEmoji({ ...self, emoji: '🐢' })).toBe('🐢');
  });
});
