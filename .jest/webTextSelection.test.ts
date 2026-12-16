import { lockWebTextSelection } from '../src/utils/web-text-selection';

describe('lockWebTextSelection', () => {
  it('is a no-op without a DOM', () => {
    expect(() => lockWebTextSelection()()).not.toThrow();
  });

  it('disables selection and restores it on release or mouseup', () => {
    const listeners: Record<string, () => void> = {};
    const style: Record<string, string> = { userSelect: 'auto' };
    vi.stubGlobal('document', {
      body: { style },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      getSelection: () => ({ removeAllRanges: vi.fn() }),
    });
    vi.stubGlobal('window', {
      addEventListener: (n: string, f: () => void) => {
        listeners[n] = f;
      },
      removeEventListener: vi.fn(),
    });
    lockWebTextSelection();
    expect(style.userSelect).toBe('none');
    listeners.mouseup();
    expect(style.userSelect).toBe('auto');
    const release = lockWebTextSelection();
    release();
    expect(style.userSelect).toBe('auto');
    vi.unstubAllGlobals();
  });
});
