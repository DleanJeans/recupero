vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined },
}));
vi.mock('react-native', () => ({
  AppState: { currentState: 'active' },
  Platform: { OS: 'android' },
  NativeModules: {},
}));
vi.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => null, requireNativeModule: () => ({}) }));
vi.mock('expo-location', () => ({}));

import { useBehaviorStore } from '../src/store/behavior-store';
import { useCuesStore } from '../src/store/cues-store';
import { useNeedsStore } from '../src/store/needs-store';
import type { SavedPlace } from '../src/types/cue';
import { getRemovePlaceMessage, removeSavedPlace } from '../src/utils/remove-saved-place';

const home: SavedPlace = { id: 'home', name: 'Home', lat: 10, lng: 106, radiusM: 30, isHome: true };

describe('removeSavedPlace', () => {
  beforeEach(() => {
    useCuesStore.setState({ cues: [], places: [home], removedPlaces: [] });
    useBehaviorStore.setState({ tasks: [] });
    useNeedsStore.getState().resumeNeed('hunger');
  });

  it('leaves tasks with the place as their own', () => {
    const id = useBehaviorStore
      .getState()
      .addTask({ title: 'Water plants', scheduledDate: '2026-12-25', stars: 1, source: 'oneOff', placeId: 'home' });
    expect(getRemovePlaceMessage(home)).toContain('Tasks for this place');
    removeSavedPlace(home);
    const task = useBehaviorStore.getState().tasks?.find(entry => entry.id === id);
    expect(task?.placeId).toBeUndefined();
    expect(task?.oneOffPlace).toEqual({ name: 'Home', emoji: undefined, lat: 10, lng: 106, radiusM: 30 });
  });

  it('resumes needs that waited for the Home that is gone', () => {
    useNeedsStore.getState().pauseNeed('hunger', { home: true });
    expect(getRemovePlaceMessage(home)).toContain("until you're home");
    removeSavedPlace(home);
    expect(useNeedsStore.getState().needs.hunger.pause).toBeUndefined();
  });

  it('says only what applies', () => {
    expect(getRemovePlaceMessage(home)).toBe('Cues using this place will be turned off.');
  });
});
