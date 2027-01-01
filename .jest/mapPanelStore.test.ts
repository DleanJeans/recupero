import { useMapPanelStore } from '../src/store/map-panel-store';
import { confirmDiscard } from '../src/utils/discard-guard-utils';

vi.mock('../src/utils/discard-guard-utils', () => ({ confirmDiscard: vi.fn() }));

const clean = { profile: false, ties: false };

describe('the panel beside the Map', () => {
  beforeEach(() => {
    vi.mocked(confirmDiscard).mockReset();
    useMapPanelStore.setState({ dirty: clean, adding: null });
  });

  it('leaves right away when nothing changed', () => {
    const then = vi.fn();
    useMapPanelStore.getState().leave(then);
    expect(then).toHaveBeenCalled();
    expect(confirmDiscard).not.toHaveBeenCalled();
  });

  it.each(['profile', 'ties'] as const)('asks first when the %s has changes, and stays unless discarded', what => {
    const then = vi.fn();
    useMapPanelStore.getState().setDirty(what, true);
    useMapPanelStore.getState().leave(then);
    expect(then).not.toHaveBeenCalled();
    expect(useMapPanelStore.getState().dirty[what]).toBe(true);

    vi.mocked(confirmDiscard).mock.calls[0][0]();
    expect(then).toHaveBeenCalled();
    expect(useMapPanelStore.getState().dirty).toEqual(clean);
  });

  it('opens Add ties for someone, and keeps that until it is closed', () => {
    useMapPanelStore.getState().openAdd('p1');
    useMapPanelStore.getState().openAdd();
    expect(useMapPanelStore.getState().adding).toEqual({ anchorId: 'p1' });

    useMapPanelStore.getState().closeAdd();
    expect(useMapPanelStore.getState().adding).toBeNull();
  });
});
