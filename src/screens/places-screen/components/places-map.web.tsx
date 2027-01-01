import 'maplibre-gl/dist/maplibre-gl.css';
import type { GeoJSONSource, LngLat, Map as MapLibreMap, Marker as MapLibreMarker } from 'maplibre-gl';
import maplibregl from 'maplibre-gl/dist/maplibre-gl-csp';
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { GeoPoint } from '../../../utils/geofence-utils';
import { distanceMeters } from '../../../utils/geofence-utils';
import { redrawMap } from '../../../utils/map-redraw-utils';
import { regionForPoints, regionForSpan } from '../../../utils/places-region-utils';
import { circleRing } from '../../../utils/places-screen-utils';
import type { PlacesMapCircle, PlacesMapHandle, PlacesMapProps } from '../types';
import { PIN_LABEL_HEIGHT, PIN_WIDTH, PlacePin } from './place-pin';

/** Free map with no key or account. No uptime promise: without it the list still works. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
/** Copied from the maplibre-gl package into public/ by metro.config.js. */
const WORKER_URL = '/maplibre-gl-csp-worker.js';
const CIRCLES = 'places';
const HOLD_MS = 520;

type Bounds = [[number, number], [number, number]];

function toBounds(region: ReturnType<typeof regionForSpan>): Bounds {
  const lat = region.latitudeDelta / 2;
  const lng = region.longitudeDelta / 2;
  return [
    [region.longitude - lng, region.latitude - lat],
    [region.longitude + lng, region.latitude + lat],
  ];
}

function circleData(circles: PlacesMapCircle[]) {
  return {
    type: 'FeatureCollection' as const,
    features: circles.map(circle => ({
      type: 'Feature' as const,
      properties: { color: circle.color, selected: circle.selected },
      geometry: { type: 'Polygon' as const, coordinates: [circleRing(circle, circle.radiusM)] },
    })),
  };
}

/** Repaints the dark style in the phone map's blue-greys, so roads and water stand out. */
function tint(map: MapLibreMap) {
  for (const layer of map.getStyle().layers) {
    const source = 'source-layer' in layer ? layer['source-layer'] : undefined;
    if (layer.type === 'background') map.setPaintProperty(layer.id, 'background-color', '#17202a');
    else if (layer.type === 'fill' && source === 'water') map.setPaintProperty(layer.id, 'fill-color', '#0e1620');
    else if (layer.type === 'fill' && source === 'park') map.setPaintProperty(layer.id, 'fill-color', '#18302a');
    else if (layer.type === 'fill' && source === 'building') map.setPaintProperty(layer.id, 'fill-color', '#1d2935');
    else if (layer.type === 'line' && source === 'transportation')
      map.setPaintProperty(layer.id, 'line-color', '#2a3a49');
    else if (layer.type === 'symbol') map.setPaintProperty(layer.id, 'text-color', '#8a96a3');
  }
}

/** A DOM marker that React draws into. */
function useMarker(map: MapLibreMap | null, point: GeoPoint, anchor: 'top' | 'center') {
  const [element] = useState(() => document.createElement('div'));
  const marker = useRef<MapLibreMarker | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the marker moves in the effect below
  useEffect(() => {
    if (!map) return;
    marker.current = new maplibregl.Marker({ element, anchor }).setLngLat([point.lng, point.lat]).addTo(map);
    return () => {
      marker.current?.remove();
      marker.current = null;
    };
  }, [map, element, anchor]);

  useEffect(() => {
    marker.current?.setLngLat([point.lng, point.lat]);
  }, [point.lat, point.lng]);

  return { element, marker };
}

function WebPin({
  map,
  pin,
  dimmed,
  onPress,
}: {
  map: MapLibreMap | null;
  pin: PlacesMapProps['pins'][number];
  dimmed: boolean;
  onPress: (id: string) => void;
}) {
  const { element, marker } = useMarker(map, pin, 'top');

  // biome-ignore lint/correctness/useExhaustiveDependencies: `map` re-runs this once the marker exists
  useEffect(() => {
    // Anchored at the top edge, then lifted so the circle's centre sits on the place
    marker.current?.setOffset([0, -pin.size / 2]);
    element.style.width = `${PIN_WIDTH}px`;
    element.style.height = `${pin.size + PIN_LABEL_HEIGHT}px`;
    element.style.zIndex = pin.selected ? '2' : '1';
    element.style.pointerEvents = dimmed ? 'none' : 'auto';
    element.style.cursor = 'pointer';
    // `map` too: the marker only exists once the map does
  }, [map, element, marker, pin.size, pin.selected, dimmed]);

  useEffect(() => {
    const press = (event: Event) => {
      event.stopPropagation();
      onPress(pin.id);
    };
    element.addEventListener('click', press);
    element.setAttribute('role', 'button');
    element.setAttribute('aria-label', pin.count > 1 ? `${pin.count} places, zoom in` : pin.name);
    return () => element.removeEventListener('click', press);
  }, [element, onPress, pin.id, pin.name, pin.count]);

  // Dimmed inside the marker: MapLibre writes the marker's own opacity itself
  return createPortal(
    <View style={dimmed && styles.dimmed}>
      <PlacePin pin={pin} />
    </View>,
    element,
  );
}

function YouDot({ map, point }: { map: MapLibreMap | null; point: GeoPoint }) {
  const { element } = useMarker(map, point, 'center');
  return createPortal(<View style={styles.you} />, element);
}

/** The web map: OpenStreetMap data drawn by MapLibre. */
export const PlacesMap = forwardRef<PlacesMapHandle, PlacesMapProps>(function PlacesMap(props, ref) {
  const { pins, circles, userPoint, dimPins, onPinPress } = props;
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [styled, setStyled] = useState(false);
  const [failed, setFailed] = useState(false);
  const callbacks = useRef(props);
  callbacks.current = props;

  useImperativeHandle(
    ref,
    () => ({
      fit: points => {
        const region = regionForPoints(points);
        if (region) map?.fitBounds(toBounds(region), { duration: 350 });
      },
      focus: (point, spanM) => map?.fitBounds(toBounds(regionForSpan(point, spanM)), { duration: 350 }),
      zoomBy: factor => map?.easeTo({ zoom: map.getZoom() + Math.log2(factor), duration: 200 }),
    }),
    [map],
  );

  useEffect(() => {
    const box = container.current;
    if (!box) return;
    maplibregl.setWorkerUrl(WORKER_URL);
    let instance: MapLibreMap;
    try {
      instance = new maplibregl.Map({
        container: box,
        style: STYLE_URL,
        center: [0, 20],
        zoom: 1,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
      });
    } catch {
      // No WebGL in this browser
      setFailed(true);
      return;
    }
    instance.touchZoomRotate.disableRotation();
    // The map's credits. On a narrow map they go on top, clear of the Add place button.
    instance.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      container.current.clientWidth < 600 ? 'top-right' : 'bottom-right',
    );

    const emit = (isGesture: boolean) => {
      const bounds = instance.getBounds();
      const center = instance.getCenter();
      const height = instance.getContainer().clientHeight || 1;
      const spanM = distanceMeters(
        { lat: bounds.getNorth(), lng: center.lng },
        { lat: bounds.getSouth(), lng: center.lng },
      );
      callbacks.current.onViewChange({
        center: { lat: center.lat, lng: center.wrap().lng },
        metersPerPx: spanM / height,
        isGesture,
      });
    };
    instance.on('moveend', event => emit(event.originalEvent != null));
    instance.on('click', () => callbacks.current.onPress());

    let ready = false;
    instance.on('load', () => {
      tint(instance);
      instance.addSource(CIRCLES, { type: 'geojson', data: circleData([]) });
      instance.addLayer({
        id: 'place-fill',
        type: 'fill',
        source: CIRCLES,
        paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['case', ['get', 'selected'], 0.25, 0.14] },
      });
      instance.addLayer({
        id: 'place-line',
        type: 'line',
        source: CIRCLES,
        paint: { 'line-color': ['get', 'color'], 'line-width': ['case', ['get', 'selected'], 3, 1.5] },
      });
      ready = true;
      setStyled(true);
    });
    instance.on('error', () => {
      if (!ready && !instance.isStyleLoaded()) setFailed(true);
    });

    // Holding (or right-clicking) a spot adds a place there
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cancel = () => clearTimeout(timer);
    const hold = (lngLat: LngLat) => callbacks.current.onLongPress({ lat: lngLat.lat, lng: lngLat.lng });
    instance.on('mousedown', event => {
      cancel();
      if (event.originalEvent.button === 0) timer = setTimeout(() => hold(event.lngLat), HOLD_MS);
    });
    instance.on('touchstart', event => {
      cancel();
      if (event.originalEvent.touches.length === 1) timer = setTimeout(() => hold(event.lngLat), HOLD_MS);
    });
    for (const type of ['mouseup', 'touchend', 'touchcancel', 'movestart'] as const) instance.on(type, cancel);
    instance.on('contextmenu', event => {
      cancel();
      hold(event.lngLat);
    });

    const observer = new ResizeObserver(() => {
      instance.resize();
    });
    observer.observe(box);

    // Once when the map is up and once when it has settled, so it never waits for a sidebar drag to look right
    let frame = 0;
    const redraw = () => {
      cancelAnimationFrame(frame);
      frame = redrawMap(box, instance, requestAnimationFrame);
    };
    instance.once('load', redraw);
    instance.once('idle', redraw);
    setMap(instance);
    callbacks.current.onReady();

    return () => {
      cancel();
      cancelAnimationFrame(frame);
      observer.disconnect();
      instance.remove();
      setMap(null);
      setStyled(false);
    };
  }, []);

  useEffect(() => {
    if (!map || !styled) return;
    (map.getSource(CIRCLES) as GeoJSONSource | undefined)?.setData(circleData(circles));
  }, [map, styled, circles]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <div
        ref={container}
        style={{ position: 'absolute', inset: 0, backgroundColor: '#17202a' }}
      />
      {failed && (
        <View
          style={styles.failed}
          pointerEvents="none"
        >
          <Text style={styles.failedText}>The map isn't loading. The list still works.</Text>
        </View>
      )}
      {pins.map(pin => (
        <WebPin
          key={pin.id}
          map={map}
          pin={pin}
          dimmed={dimPins}
          onPress={onPinPress}
        />
      ))}
      {userPoint && (
        <YouDot
          map={map}
          point={userPoint}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  dimmed: { opacity: 0.45 },
  you: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: '#fff',
    backgroundColor: '#2f8df5',
  },
  failed: { position: 'absolute', top: 12, left: 12, right: 12, alignItems: 'center' },
  failedText: {
    color: Colors.text.secondary,
    backgroundColor: Colors.bg.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },
});
