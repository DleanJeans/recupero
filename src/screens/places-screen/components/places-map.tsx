import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import MapView, { Circle, type LatLng } from 'react-native-maps';
import type { GeoPoint } from '../../../utils/geofence-utils';
import { DARK_MAP_STYLE } from '../../../utils/map-style';
import { regionForPoints, regionForSpan } from '../../../utils/places-region-utils';
import { metersPerPixel } from '../../../utils/places-screen-utils';
import type { PlacesMapHandle, PlacesMapProps } from '../types';
import { PlaceMarkerPin } from './place-marker-pin';

const ANIMATE_MS = 350;
const WORLD_REGION = { latitude: 20, longitude: 0, latitudeDelta: 100, longitudeDelta: 100 };

/** The phone's map (Google Maps). The web one is places-map.web.tsx. */
export const PlacesMap = forwardRef<PlacesMapHandle, PlacesMapProps>(function PlacesMap(
  { pins, circles, dimPins, onPinPress, onViewChange, onPress, onLongPress, onReady },
  ref,
) {
  const mapRef = useRef<MapView>(null);
  const height = useRef(1);
  const region = useRef(WORLD_REGION);

  useImperativeHandle(ref, () => ({
    fit: points => {
      const next = regionForPoints(points);
      if (next) mapRef.current?.animateToRegion(next, ANIMATE_MS);
    },
    focus: (point, spanM) => mapRef.current?.animateToRegion(regionForSpan(point, spanM), ANIMATE_MS),
    zoomBy: factor => {
      const current = region.current;
      mapRef.current?.animateToRegion(
        {
          ...current,
          latitudeDelta: current.latitudeDelta / factor,
          longitudeDelta: current.longitudeDelta / factor,
        },
        ANIMATE_MS,
      );
    },
  }));

  const toPoint = (coordinate: LatLng): GeoPoint => ({ lat: coordinate.latitude, lng: coordinate.longitude });

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(event: LayoutChangeEvent) => {
        height.current = event.nativeEvent.layout.height;
      }}
    >
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={WORLD_REGION}
        customMapStyle={DARK_MAP_STYLE}
        userInterfaceStyle="dark"
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        onMapReady={onReady}
        onRegionChangeComplete={(next, details) => {
          region.current = next;
          onViewChange({
            center: toPoint(next),
            metersPerPx: metersPerPixel(next.latitudeDelta, height.current),
            isGesture: details?.isGesture === true,
          });
        }}
        onPress={event => {
          if (event.nativeEvent.action !== 'marker-press') onPress();
        }}
        onLongPress={event => onLongPress(toPoint(event.nativeEvent.coordinate))}
      >
        {circles.map(circle => (
          <Circle
            key={`${circle.id}-${circle.selected}`}
            center={{ latitude: circle.lat, longitude: circle.lng }}
            radius={circle.radiusM}
            fillColor={`${circle.color}${circle.selected ? '40' : '26'}`}
            strokeColor={circle.color}
            strokeWidth={circle.selected ? 3 : 1.5}
          />
        ))}
        {pins.map(pin => (
          <PlaceMarkerPin
            key={pin.id}
            pin={pin}
            dimmed={dimPins}
            onPress={onPinPress}
          />
        ))}
      </MapView>
    </View>
  );
});
