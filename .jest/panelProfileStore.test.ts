import { usePanelProfileStore } from '../src/store/panel-profile-store';
import { confirmDiscard } from '../src/utils/discard-guard-utils';

vi.mock('../src/utils/discard-guard-utils', () => ({ confirmDiscard: vi.fn() }));

describe('leaving the profile beside the Map', () => {
  beforeEach(() => {
    vi.mocked(confirmDiscard).mockReset();
    usePanelProfileStore.setState({ dirty: false });
  });

  it('leaves right away when nothing changed', () => {
    const then = vi.fn();
    usePanelProfileStore.getState().leave(then);
    expect(then).toHaveBeenCalled();
    expect(confirmDiscard).not.toHaveBeenCalled();
  });

  it('asks first when there are changes, and stays unless they are discarded', () => {
    const then = vi.fn();
    usePanelProfileStore.getState().setDirty(true);
    usePanelProfileStore.getState().leave(then);
    expect(then).not.toHaveBeenCalled();
    expect(usePanelProfileStore.getState().dirty).toBe(true);

    vi.mocked(confirmDiscard).mock.calls[0][0]();
    expect(then).toHaveBeenCalled();
    expect(usePanelProfileStore.getState().dirty).toBe(false);
  });
});
