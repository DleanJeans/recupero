// react-native-maps for the web version. The library only has native (Google Maps SDK) views, so on the
// web a map is a plain dark box with a note, and its markers, circles and lines draw nothing.
// metro.config.js points web imports of react-native-maps here.
import { type ReactNode, useEffect } from 'react';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

export interface LatLng {
  latitude: number;
  longitude: number;
}

export interface MapStyleElement {
  featureType?: string;
  elementType?: string;
  stylers: object[];
}

export const PROVIDER_GOOGLE = 'google';
export const PROVIDER_DEFAULT = undefined;

interface MapViewProps {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  onMapLoaded?: () => void;
  [key: string]: unknown;
}

export default function MapView({ style, onMapLoaded }: MapViewProps) {
  // The box is all there is to load, so a screen's "Loading map" cover must not stay over the note
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per map, like the native event
  useEffect(() => onMapLoaded?.(), []);

  return (
    <View style={[styles.map, style]}>
      <Text style={styles.note}>The map shows in the phone app</Text>
    </View>
  );
}

const Nothing = (_props: Record<string, unknown>) => null;
export const Marker = Nothing;
export const Circle = Nothing;
export const Polyline = Nothing;
export const Polygon = Nothing;
export const Callout = Nothing;

const styles = StyleSheet.create({
  map: { backgroundColor: '#1d2026', alignItems: 'center', justifyContent: 'center' },
  note: { color: '#8a8f98', fontSize: 13 },
});
