// @ts-nocheck - uses node fs/path, whose typings are present in CI but not in every setup
const fs = require('fs');
const path = require('path');

const { alert, dispatch, guard, slots } = vi.hoisted(() => ({
  alert: vi.fn(),
  dispatch: vi.fn(),
  /** What the screen last registered: whether it holds the way out, and what runs when someone tries. */
  guard: { prevent: false, onTry: undefined },
  slots: { values: [], next: 0 },
}));
vi.mock('react-native', () => ({ Alert: { alert } }));
vi.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ dispatch }),
  usePreventRemove: (prevent, onTry) => Object.assign(guard, { prevent, onTry }),
}));
// Just enough React to call a hook: state and refs live in slots, in the order they are asked for
vi.mock('react', () => {
  const slot = initial => {
    const index = slots.next++;
    if (!(index in slots.values)) slots.values[index] = typeof initial === 'function' ? initial() : initial;
    return index;
  };
  return {
    useCallback: fn => fn,
    useRef: initial => slots.values[slot({ current: initial })],
    useState: initial => {
      const index = slot(initial);
      return [slots.values[index], next => (slots.values[index] = next)];
    },
  };
});

import { useDiscardGuard, useFormChanged } from '../src/hooks/use-discard-guard';
import { isBackAction } from '../src/utils/discard-guard-utils';

const SWIPE = { type: 'POP', payload: { count: 1 }, source: 'form' };
const render = hook => {
  slots.next = 0;
  return hook();
};
/** Someone tries to leave: like the navigator, only a held way out reaches the screen. */
const tryLeaving = (action = SWIPE) => (guard.prevent ? guard.onTry({ data: { action } }) : dispatch(action));
const press = label =>
  alert.mock.calls
    .at(-1)[2]
    .find(button => button.text === label)
    .onPress?.();

beforeEach(() => {
  alert.mockClear();
  dispatch.mockClear();
  slots.values = [];
});

describe('useDiscardGuard', () => {
  it('leaves without asking when nothing changed', () => {
    render(() => useDiscardGuard(false));
    expect(guard.prevent).toBe(false);
    tryLeaving();
    expect(alert).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(SWIPE);
  });

  it('asks first when something changed, and stays on Keep editing', () => {
    render(() => useDiscardGuard(true));
    expect(guard.prevent).toBe(true);
    tryLeaving();
    expect(alert.mock.calls[0][0]).toBe('Discard changes?');
    press('Keep editing');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('finishes the same way out on Discard', () => {
    render(() => useDiscardGuard(true));
    tryLeaving();
    press('Discard');
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(SWIPE);
  });

  it('asks nothing right after Save, in the same tick and after the next render', () => {
    const leave = render(() => useDiscardGuard(true));
    leave();
    tryLeaving({ type: 'GO_BACK' });
    expect(alert).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'GO_BACK' });
    render(() => useDiscardGuard(true));
    expect(guard.prevent).toBe(false);
  });

  it('closes a form inside a screen instead of the screen, asking only when it changed', () => {
    const closeForm = vi.fn();
    render(() => useDiscardGuard(false, closeForm));
    tryLeaving();
    expect(alert).not.toHaveBeenCalled();
    expect(closeForm).toHaveBeenCalledTimes(1);

    render(() => useDiscardGuard(true, closeForm));
    tryLeaving();
    expect(closeForm).toHaveBeenCalledTimes(1);
    press('Discard');
    expect(closeForm).toHaveBeenCalledTimes(2);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('lets a jump to another screen through instead of closing the form inside', () => {
    const closeForm = vi.fn();
    render(() => useDiscardGuard(false, closeForm));
    tryLeaving({ type: 'REPLACE' });
    expect(closeForm).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: 'REPLACE' });
  });
});

describe("the browser's Back", () => {
  const forward = vi.fn();
  const during = type => vi.stubGlobal('window', { event: { type }, history: { forward } });
  beforeEach(() => forward.mockClear());
  afterEach(() => vi.unstubAllGlobals());

  it('puts the address forward again when the screen stays', () => {
    during('popstate');
    render(() => useDiscardGuard(true));
    tryLeaving();
    expect(forward).not.toHaveBeenCalled();
    press('Keep editing');
    expect(forward).toHaveBeenCalledTimes(1);

    render(() => useDiscardGuard(false, vi.fn()));
    tryLeaving();
    expect(forward).toHaveBeenCalledTimes(2);
  });

  it('leaves the address alone on Discard, and after any other way back', () => {
    during('popstate');
    render(() => useDiscardGuard(true));
    tryLeaving();
    press('Discard');
    during('click');
    tryLeaving();
    press('Keep editing');
    expect(forward).not.toHaveBeenCalled();
  });
});

describe('useFormChanged', () => {
  it('compares with the values the form opened with, unset and missing alike', () => {
    expect(render(() => useFormChanged({ name: 'Gym', icon: undefined }))).toBe(false);
    expect(render(() => useFormChanged({ name: 'Gym' }))).toBe(false);
    expect(render(() => useFormChanged({ name: 'Gym 2' }))).toBe(true);
    expect(render(() => useFormChanged({ name: 'Gym' }))).toBe(false);
  });
});

it('counts the header, the phone and the swipe as going back, not a jump elsewhere', () => {
  expect(['GO_BACK', 'POP'].every(type => isBackAction({ type }))).toBe(true);
  expect(['RESET', 'REPLACE', 'NAVIGATE'].some(type => isBackAction({ type }))).toBe(false);
});

/** iOS has already taken the screen away when a beforeRemove listener says no (REC-122). */
it('no screen shown on iPhone stops a close with beforeRemove', () => {
  const src = path.join(__dirname, '..', 'src');
  const users = fs
    .readdirSync(src, { recursive: true })
    .map(file => file.split(path.sep).join('/'))
    .filter(file => /\.tsx?$/.test(file))
    .filter(file => fs.readFileSync(path.join(src, file), 'utf8').includes("addListener('beforeRemove'"));
  // ScreenFrame's own slide, which iPhone doesn't use
  expect(users).toEqual(['components/screen-frame.tsx']);
});

it('screens with a slider, a map or a canvas go back only from the edge on iPhone', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'App.tsx'), 'utf8');
  const options = name => app.match(new RegExp(`name="${name}"\\s+component=\\{\\w+\\}\\s+options=\\{(\\w+)\\}`))?.[1];
  for (const name of ['SavedPlaces', 'LocationEdit', 'CueForm', 'Person', 'Settings', 'ProjectTree']) {
    expect([name, options(name)]).toEqual([name, 'EDGE_SWIPE_SCREEN_OPTIONS']);
  }
  expect(options('Dashboard')).toBe('FADE_EDGE_SWIPE');
});
