vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}));

import { useCuesStore } from '../src/store/cues-store';
import type { SavedPlace } from '../src/types/cue';
import { getPlaceStays } from '../src/utils/sunlight-timeline-utils';
import { getOutdoorRanges, getPastIndoorPlaces } from '../src/utils/sunlight-utils';

const MIN = 60_000;
const T0 = new Date(2026, 11, 25, 8, 0).getTime();
const home: SavedPlace = { id: 'home', name: 'Home', lat: 10, lng: 106, radiusM: 30, isHome: true };
const gym: SavedPlace = { id: 'gym', name: 'Gym', lat: 10.01, lng: 106.01, radiusM: 30, isHome: false };
const at = (minutes: number) => T0 + minutes * MIN;
// Home until 9:00, at the gym 9:30-10:40, home from 11:05
const events = [
  { ts: at(60), kind: 'exit' as const, placeId: 'home' },
  { ts: at(90), kind: 'enter' as const, placeId: 'gym' },
  { ts: at(160), kind: 'exit' as const, placeId: 'gym' },
  { ts: at(185), kind: 'enter' as const, placeId: 'home' },
];
const samples = [
  { ts: at(0), placeId: 'home' },
  { ts: at(100), placeId: 'gym' },
  { ts: at(140), placeId: 'gym' },
];
const outside = (indoor: SavedPlace[]) =>
  getOutdoorRanges(events, samples, indoor, T0, at(300)).reduce((sum, r) => sum + (r.end - r.start) / MIN, 0);

describe('sunlight after deleting a place', () => {
  beforeEach(() => useCuesStore.setState({ cues: [], places: [home, gym], removedPlaces: [] }));

  it('keeps the time there indoors', () => {
    const before = outside(getPastIndoorPlaces([home, gym], [], []));
    expect(before).toBe(55);
    useCuesStore.getState().removePlace('gym');
    const { places, removedPlaces } = useCuesStore.getState();
    expect(places).toEqual([home]);
    expect(removedPlaces).toEqual([{ ...gym, removedAt: expect.any(Number) }]);
    const indoor = getPastIndoorPlaces(places, removedPlaces, []);
    expect(outside(indoor)).toBe(before);
    expect(getPlaceStays(events, samples, indoor, T0, at(300)).map(stay => stay.placeId)).toContain('gym');
  });

  it('keeps a deleted place that counted as outside outside', () => {
    useCuesStore.getState().removePlace('gym');
    const { places, removedPlaces } = useCuesStore.getState();
    expect(getPastIndoorPlaces(places, removedPlaces, ['gym']).map(place => place.id)).toEqual(['home']);
  });
});
