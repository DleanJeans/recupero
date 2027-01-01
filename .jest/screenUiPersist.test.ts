import AsyncStorage from '@react-native-async-storage/async-storage';
import { useScreenUiStore } from '../src/store/screen-ui-store';

vi.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  return {
    default: {
      getItem: async (key: string) => data.get(key) ?? null,
      setItem: async (key: string, value: string) => void data.set(key, value),
      removeItem: async (key: string) => void data.delete(key),
    },
  };
});

describe('saved screen tabs', () => {
  it('opens the Social map on the family tree', () => {
    expect(useScreenUiStore.getState().socialMapMode).toBe('tree');
  });

  it('comes back to the tabs left open after a reload', async () => {
    const state = useScreenUiStore.getState();
    state.setSocialTab('map');
    state.setSocialMapMode('circle');
    state.toggleFamilyTreeTurned();
    state.setSettingsTab('app');
    state.setAdenosineTab('sleeps');
    const saved = (await AsyncStorage.getItem('screen-ui')) as string;

    useScreenUiStore.setState({
      socialTab: 'people',
      socialMapMode: 'tree',
      familyTreeTurned: false,
      settingsTab: 'general',
      adenosineTab: 'graph',
    });
    await AsyncStorage.setItem('screen-ui', saved);
    await useScreenUiStore.persist.rehydrate();

    expect(useScreenUiStore.getState()).toMatchObject({
      socialTab: 'map',
      socialMapMode: 'circle',
      familyTreeTurned: true,
      settingsTab: 'app',
      adenosineTab: 'sleeps',
    });
  });

  it('saves only the tabs', async () => {
    useScreenUiStore.getState().setHomeTab('timeline');
    useScreenUiStore.getState().setTaskScreenSelectedDate('2026-12-31');
    const { state } = JSON.parse((await AsyncStorage.getItem('screen-ui')) as string);
    expect(state.homeTab).toBe('timeline');
    expect(Object.keys(state).sort()).toEqual([
      'adenosineTab',
      'dayScreenMetadataRange',
      'familyTreeTurned',
      'homeTab',
      'identityPeriod',
      'identityView',
      'inventoryPlace',
      'settingsTab',
      'socialMapMode',
      'socialTab',
      'taskScreenTab',
    ]);
  });
});
