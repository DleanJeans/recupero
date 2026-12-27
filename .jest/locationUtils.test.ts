import * as Location from 'expo-location';
import { getCurrentPoint, getCurrentPointIfPermitted } from '../src/utils/location-utils';

vi.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: vi.fn(),
  requestForegroundPermissionsAsync: vi.fn(),
  getLastKnownPositionAsync: vi.fn(async () => ({ coords: { latitude: 1, longitude: 2 } })),
  getCurrentPositionAsync: vi.fn(),
}));

const permission = (status: string) => ({ status }) as Location.LocationPermissionResponse;
const has = vi.mocked(Location.getForegroundPermissionsAsync);
const request = vi.mocked(Location.requestForegroundPermissionsAsync);

// On Android any permission request pauses the app, so the Journal lost its keyboard each time it read the place
describe('reading the current place', () => {
  beforeEach(() => {
    has.mockReset();
    request.mockReset();
  });

  it('requests nothing once location is allowed', async () => {
    has.mockResolvedValue(permission('granted'));
    expect(await getCurrentPoint()).toEqual({ lat: 1, lng: 2 });
    expect(await getCurrentPointIfPermitted()).toEqual({ lat: 1, lng: 2 });
    expect(request).not.toHaveBeenCalled();
  });

  it('asks when location is not allowed yet', async () => {
    has.mockResolvedValue(permission('undetermined'));
    request.mockResolvedValueOnce(permission('granted')).mockResolvedValueOnce(permission('denied'));
    expect(await getCurrentPoint()).toEqual({ lat: 1, lng: 2 });
    expect(await getCurrentPoint()).toBeNull();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('never asks from the quiet read', async () => {
    has.mockResolvedValue(permission('denied'));
    expect(await getCurrentPointIfPermitted()).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });
});
