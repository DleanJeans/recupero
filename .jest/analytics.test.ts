vi.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => undefined), removeItem: vi.fn() },
}));

import { useTimerStore } from '../src/store/timer-store';
import {
  type AnalyticsSink,
  cleanProps,
  createScreenFilter,
  DEFAULT_POSTHOG_HOST,
  isAutomatedBrowser,
  readAnalyticsConfig,
  setAnalyticsSink,
  trackEvent,
  trackScreen,
} from '../src/utils/analytics';

const fakeSink = () => {
  const sink = { capture: vi.fn(), screen: vi.fn() } satisfies AnalyticsSink;
  setAnalyticsSink(sink);
  return sink;
};

afterEach(() => setAnalyticsSink(null));

describe('readAnalyticsConfig', () => {
  it('is off without a key', () => {
    expect(readAnalyticsConfig(undefined, undefined)).toBeNull();
    expect(readAnalyticsConfig('  ', 'https://eu.i.posthog.com')).toBeNull();
  });
  it('uses the default host and trims a trailing slash', () => {
    expect(readAnalyticsConfig('phc_abc', undefined)).toEqual({ key: 'phc_abc', host: DEFAULT_POSTHOG_HOST });
    expect(readAnalyticsConfig(' phc_abc ', 'https://eu.i.posthog.com/')).toEqual({
      key: 'phc_abc',
      host: 'https://eu.i.posthog.com',
    });
  });
});

describe('isAutomatedBrowser', () => {
  it('spots a scripted or headless browser', () => {
    expect(isAutomatedBrowser({ webdriver: true, userAgent: 'Mozilla/5.0 Chrome/140' })).toBe(true);
    expect(isAutomatedBrowser({ webdriver: false, userAgent: 'Mozilla/5.0 HeadlessChrome/140' })).toBe(true);
  });
  it('counts a normal browser and a phone', () => {
    expect(isAutomatedBrowser({ webdriver: false, userAgent: 'Mozilla/5.0 Chrome/140' })).toBe(false);
    expect(isAutomatedBrowser({})).toBe(false);
    expect(isAutomatedBrowser(undefined)).toBe(false);
  });
});

describe('cleanProps', () => {
  it('keeps flags, numbers and short id-like text only', () => {
    expect(
      cleanProps({
        stacked: true,
        count: 2,
        source: 'manual',
        note: 'had a rough day with Sam',
        long: 'x'.repeat(41),
        bad: Number.NaN,
      }),
    ).toEqual({ stacked: true, count: 2, source: 'manual' });
  });
  it('returns undefined when nothing is left', () => {
    expect(cleanProps({ note: 'free text here' })).toBeUndefined();
    expect(cleanProps(undefined)).toBeUndefined();
  });
});

describe('createScreenFilter', () => {
  it('skips empty names and repeats of the same screen', () => {
    const filter = createScreenFilter();
    expect(filter(undefined)).toBeNull();
    expect(filter('Home')).toBe('Home');
    expect(filter('Home')).toBeNull();
    expect(filter('Timer')).toBe('Timer');
    expect(filter('Home')).toBe('Home');
  });
});

describe('trackEvent and trackScreen', () => {
  it('do nothing and never throw without a client', () => {
    expect(() => trackEvent('log_saved', { stacked: false })).not.toThrow();
    expect(() => trackScreen('Home')).not.toThrow();
  });
  it('send cleaned events and screen changes to the client', () => {
    const sink = fakeSink();
    trackEvent('log_saved', { stacked: true, note: 'secret words' });
    expect(sink.capture).toHaveBeenCalledWith('log_saved', { stacked: true });
    trackScreen('Settings');
    trackScreen('Settings');
    expect(sink.screen).toHaveBeenCalledTimes(1);
    expect(sink.screen).toHaveBeenCalledWith('Settings');
  });
  it('swallow a client error so the action still runs', () => {
    setAnalyticsSink({
      capture: () => {
        throw new Error('offline');
      },
      screen: () => {
        throw new Error('offline');
      },
    });
    expect(() => trackEvent('task_completed')).not.toThrow();
    expect(() => trackScreen('Day')).not.toThrow();
  });
  it('counts a started timer', () => {
    const sink = fakeSink();
    useTimerStore.getState().start('behavior-1', 1000);
    expect(sink.capture).toHaveBeenCalledWith('timer_started', { source: 'manual' });
  });
});
