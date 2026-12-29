const { platform, alert, openURL } = vi.hoisted(() => ({
  platform: { OS: 'ios' },
  alert: vi.fn(),
  openURL: vi.fn((_url: string) => Promise.resolve()),
}));

vi.mock('react-native', () => ({ Platform: platform, Alert: { alert }, Linking: { openURL } }));

import { openDirectionsInMaps, openInMaps } from '../src/utils/open-in-maps';

const press = (label: string) =>
  alert.mock.calls[0][2].find((button: { text: string }) => button.text === label).onPress();

describe('opening maps', () => {
  beforeEach(() => {
    platform.OS = 'ios';
    alert.mockClear();
    openURL.mockClear();
  });

  it('asks on iPhone, and offers Apple Maps', () => {
    openInMaps(16.05, 108.2, 'Gym');
    expect(openURL).not.toHaveBeenCalled();
    press('Apple Maps');
    expect(openURL).toHaveBeenCalledWith('https://maps.apple.com/?ll=16.05,108.2&q=Gym');
  });

  it('routes from the previous place in Apple Maps', () => {
    openDirectionsInMaps({ lat: 1, lng: 2 }, { lat: 3, lng: 4 });
    press('Apple Maps');
    expect(openURL).toHaveBeenCalledWith('https://maps.apple.com/?daddr=3,4&saddr=1,2&dirflg=d');
  });

  it('opens straight away on Android', () => {
    platform.OS = 'android';
    openInMaps(16.05, 108.2);
    expect(alert).not.toHaveBeenCalled();
    expect(openURL).toHaveBeenCalledWith('geo:16.05,108.2?q=16.05%2C108.2');
  });
});
