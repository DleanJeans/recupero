import { createPageOrientation, KEYBOARD_CLOSE_MS } from '../src/utils/page-orientation';

function fakeWindow(width: number, height: number) {
  const handlers: Record<string, () => void> = {};
  const documentElement = { clientWidth: width, clientHeight: height };
  const document = {
    documentElement,
    activeElement: null as unknown,
    addEventListener: (name: string, handler: () => void) => {
      handlers[name] = handler;
    },
  };
  const win = {
    document,
    addEventListener: (name: string, handler: () => void) => {
      handlers[name] = handler;
    },
  };
  return {
    win: win as unknown as Window,
    resize: (w: number, h: number) => {
      documentElement.clientWidth = w;
      documentElement.clientHeight = h;
      handlers.resize();
    },
    focus: (element: object) => {
      document.activeElement = element;
    },
    blur: () => {
      document.activeElement = null;
      handlers.focusout();
    },
  };
}

describe('createPageOrientation', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('follows the page when nothing is being typed', () => {
    const page = fakeWindow(412, 640);
    const orientation = createPageOrientation(page.win);
    const listener = vi.fn();
    orientation.subscribe(listener);
    expect(orientation.get()).toBe(false);
    page.resize(900, 412);
    expect(orientation.get()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('stays portrait while the keyboard opens and closes', () => {
    const page = fakeWindow(412, 640);
    const orientation = createPageOrientation(page.win);
    const listener = vi.fn();
    orientation.subscribe(listener);
    page.focus({ tagName: 'INPUT', type: 'text' });
    page.resize(412, 330);
    expect(orientation.get()).toBe(false);
    page.blur();
    page.resize(412, 400);
    page.resize(412, 640);
    vi.advanceTimersByTime(KEYBOARD_CLOSE_MS);
    expect(orientation.get()).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });

  it('catches up after typing when the page was really turned', () => {
    const page = fakeWindow(412, 640);
    const orientation = createPageOrientation(page.win);
    page.focus({ tagName: 'TEXTAREA' });
    page.resize(900, 412);
    expect(orientation.get()).toBe(false);
    page.blur();
    vi.advanceTimersByTime(KEYBOARD_CLOSE_MS);
    expect(orientation.get()).toBe(true);
  });

  it('is not held by a focused checkbox', () => {
    const page = fakeWindow(412, 640);
    const orientation = createPageOrientation(page.win);
    page.focus({ tagName: 'INPUT', type: 'checkbox' });
    page.resize(900, 412);
    expect(orientation.get()).toBe(true);
  });
});
