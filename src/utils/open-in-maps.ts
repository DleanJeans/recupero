import { Alert, Linking, Platform } from 'react-native';

/** What a menu row that opens a place says: iPhone asks which maps app, Android opens Google Maps. */
export const OPEN_IN_MAPS_LABEL = Platform.OS === 'ios' ? 'Open in Maps' : 'Open in Google Maps';

/** iPhone has Apple Maps built in, and Google Maps only opens its app there when it is installed. */
function chooseMapsApp(openApple: () => void, openGoogle: () => void) {
  Alert.alert('Open in Maps', undefined, [
    { text: 'Apple Maps', onPress: openApple },
    { text: 'Google Maps', onPress: openGoogle },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

/** Opens a spot in Google Maps (or the browser when it is not installed) with a pin and label. iPhone asks first. */
export function openInMaps(lat: number, lng: number, label?: string) {
  const query = `${lat},${lng}`;
  // The https link opens the Maps app when present and the web map otherwise; the label shows as the pin name via geo:.
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  const failed = () => Alert.alert('Could not open Maps', 'No maps app or browser could open this place.');
  if (Platform.OS === 'ios') {
    const apple = `https://maps.apple.com/?ll=${query}&q=${encodeURIComponent(label || query)}`;
    chooseMapsApp(
      () => Linking.openURL(apple).catch(failed),
      () => Linking.openURL(url).catch(failed),
    );
    return;
  }
  const geo = `geo:${query}?q=${encodeURIComponent(`${query}${label ? `(${label})` : ''}`)}`;
  Linking.openURL(geo).catch(() => Linking.openURL(url).catch(failed));
}

interface MapsPoint {
  lat: number;
  lng: number;
}

/** Opens a driving route in maps. Without `from` it starts at the user's current location. iPhone asks which app. */
export function openDirectionsInMaps(from: MapsPoint | undefined, to: MapsPoint) {
  const origin = from ? `&origin=${from.lat},${from.lng}` : '';
  const url = `https://www.google.com/maps/dir/?api=1${origin}&destination=${to.lat},${to.lng}&travelmode=driving`;
  const failed = () => Alert.alert('Could not open Maps', 'No maps app or browser could open the route.');
  const openGoogle = () => Linking.openURL(url).catch(failed);
  if (Platform.OS === 'ios') {
    const start = from ? `&saddr=${from.lat},${from.lng}` : '';
    const apple = `https://maps.apple.com/?daddr=${to.lat},${to.lng}${start}&dirflg=d`;
    chooseMapsApp(() => Linking.openURL(apple).catch(failed), openGoogle);
    return;
  }
  openGoogle();
}
