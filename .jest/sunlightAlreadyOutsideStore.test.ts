jest.mock('../src/utils/sunlight-persist', () => ({
  sunlightStorage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}));

import { useSunlightStore } from '../src/store/sunlight-store';

describe('already outside in the store', () => {
  beforeEach(() => useSunlightStore.setState({ alreadyOutside: null, samples: [] }));

  it('start counts you as away right away', () => {
    useSunlightStore.getState().startAlreadyOutside(['home']);
    const state = useSunlightStore.getState();
    expect(state.alreadyOutside?.placeIds).toEqual(['home']);
    expect(state.samples.at(-1)?.placeId).toBeNull();
  });
  it('stop ends it and puts you back at the place', () => {
    useSunlightStore.getState().startAlreadyOutside(['home']);
    useSunlightStore.getState().stopAlreadyOutside();
    const state = useSunlightStore.getState();
    expect(state.alreadyOutside).toBeNull();
    expect(state.samples.at(-1)?.placeId).toBe('home');
  });
});
