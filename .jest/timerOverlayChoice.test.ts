import { hasFloatingTimerSetting, isTimerOverlayHidden, setTimerOverlayShown } from '../src/utils/launch-app';

const native = vi.hoisted(() => ({ AppUsage: null as Record<string, unknown> | null }));
vi.mock('../modules/app-usage', () => native);

describe('floating timer choice', () => {
  afterEach(() => {
    native.AppUsage = null;
  });

  it('is unknown without the module, or on a build made before the switch', () => {
    expect(isTimerOverlayHidden()).toBeNull();
    native.AppUsage = { startTimerOverlay: () => true };
    expect(isTimerOverlayHidden()).toBeNull();
    expect(() => setTimerOverlayShown(true)).not.toThrow();
  });

  it('has a setting only where the module is, also on a build made before the switch', () => {
    expect(hasFloatingTimerSetting()).toBe(false);
    native.AppUsage = { startTimerOverlay: () => true };
    expect(hasFloatingTimerSetting()).toBe(true);
    native.AppUsage = { isTimerOverlayHidden: () => false };
    expect(hasFloatingTimerSetting()).toBe(true);
  });

  it('brings a dismissed timer back, and hides it again', () => {
    let hidden = true;
    native.AppUsage = {
      isTimerOverlayHidden: () => hidden,
      setTimerOverlayShown: (shown: boolean) => {
        hidden = !shown;
      },
    };
    expect(isTimerOverlayHidden()).toBe(true);
    setTimerOverlayShown(true);
    expect(isTimerOverlayHidden()).toBe(false);
    setTimerOverlayShown(false);
    expect(isTimerOverlayHidden()).toBe(true);
  });

  it('is unknown when the native call fails', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    native.AppUsage = {
      isTimerOverlayHidden: () => {
        throw new Error('no context');
      },
    };
    expect(isTimerOverlayHidden()).toBeNull();
    warn.mockRestore();
  });
});
