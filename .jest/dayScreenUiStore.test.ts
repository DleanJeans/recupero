import { useScreenUiStore } from '../src/store/screen-ui-store';
import { AUTO_STACK_WINDOW_MS } from '../src/utils/day-timeline-utils';

describe('Stats screen UI state', () => {
  it('has no Logs/Metadata tab state any more', () => {
    const state = useScreenUiStore.getState() as unknown as Record<string, unknown>;
    expect(state.dayScreenSelectedTab).toBeUndefined();
    expect(state.setDayScreenSelectedTab).toBeUndefined();
    expect(state.dayScreenMetadataRange).toBe('day');
  });

  it('keeps the auto-stack window used by stack suggestions', () => {
    expect(AUTO_STACK_WINDOW_MS).toBe(180000);
  });
});
