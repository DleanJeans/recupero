import { useCuesStore } from '../src/store/cues-store';
import { useNeedsStore } from '../src/store/needs-store';
import { EMPTY_PERSON, usePeopleStore } from '../src/store/people-store';
import { useSunlightStore } from '../src/store/sunlight-store';
import type { SavedPlace } from '../src/types/cue';
import '../src/utils/home-stay-source';
import { readHomeStays } from '../src/utils/home-stay-utils';

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}));

const HOUR = 3_600_000;
const T0 = new Date(2027, 0, 2, 10).getTime();
const flat: SavedPlace = { id: 'flat', name: 'Old flat', lat: 10, lng: 10, radiusM: 50, isHome: true };

describe('stays at people’s homes, from what Sunlight recorded', () => {
  beforeEach(() => {
    useCuesStore.setState({ places: [flat] });
    useSunlightStore.setState({
      enabled: true,
      trackingSince: 0,
      outdoorPlaceIds: [],
      samples: [],
      events: [{ id: 'e', kind: 'enter', placeId: 'flat', ts: T0 }] as never,
    });
    usePeopleStore.setState({ people: [{ ...EMPTY_PERSON, id: 'ana', name: 'Ana', createdAt: 1, placeId: 'flat' }] });
  });

  it('counts your own Home when someone else lives there too', () => {
    expect(readHomeStays(T0 + HOUR)).toMatchObject([{ placeId: 'flat', end: T0 + HOUR, ongoing: true }]);
    // The same minute is worked out once, but the end still follows the clock
    expect(readHomeStays(T0 + HOUR + 20_000)[0].end).toBe(T0 + HOUR + 20_000);
  });

  it('has none when nobody lives there, or nobody is watching for you to leave', () => {
    useSunlightStore.setState({ enabled: false });
    expect(readHomeStays(T0 + HOUR)).toEqual([]);
    useSunlightStore.setState({ enabled: true });
    usePeopleStore.setState({ people: [] });
    expect(readHomeStays(T0 + HOUR)).toEqual([]);
  });

  it('a top-up adds to the level the stay brought Social to', () => {
    useNeedsStore.setState({ checkIns: [{ id: 'c', needId: 'social', ts: T0, level: 20, source: 'tap' }] });
    useNeedsStore.getState().updateLevel('social', 10, T0 + 2 * HOUR);
    expect(useNeedsStore.getState().checkIns.at(-1)?.level).toBeGreaterThan(50);
  });
});
