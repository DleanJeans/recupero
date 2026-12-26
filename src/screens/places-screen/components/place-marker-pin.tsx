import React, { useEffect, useState } from 'react';
import { Marker } from 'react-native-maps';
import type { PlacesMapPin } from '../types';
import { PIN_LABEL_HEIGHT, PlacePin } from './place-pin';

/** How long a marker keeps re-rendering so an image icon can finish loading before it is frozen. */
const SETTLE_MS = 1500;

interface PlaceMarkerPinProps {
  pin: PlacesMapPin;
  dimmed: boolean;
  onPress: (id: string) => void;
}

/** A `PlacePin` as a marker on the phone's map. */
export function PlaceMarkerPin({ pin, dimmed, onPress }: PlaceMarkerPinProps) {
  const [settling, setSettling] = useState(true);
  const look = `${pin.icon}|${pin.name}|${pin.value}|${pin.size}|${pin.selected}|${pin.count}|${pin.color}`;

  // biome-ignore lint/correctness/useExhaustiveDependencies: redraw the marker when its look changes
  useEffect(() => {
    setSettling(true);
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [look]);

  return (
    <Marker
      coordinate={{ latitude: pin.lat, longitude: pin.lng }}
      anchor={{ x: 0.5, y: pin.size / 2 / (pin.size + PIN_LABEL_HEIGHT) }}
      opacity={dimmed ? 0.45 : 1}
      zIndex={pin.selected ? 2 : 1}
      tracksViewChanges={settling}
      // The map would otherwise pan to the marker and open its own callout
      stopPropagation
      onPress={() => onPress(pin.id)}
    >
      <PlacePin pin={pin} />
    </Marker>
  );
}
