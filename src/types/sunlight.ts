/** Where the app found the phone when it checked (app opened or brought back), so a missed geofence event can't count all day. */
export interface SunlightPresenceSample {
  ts: number;
  /** The tracked place the phone was inside, or null if it was away from all of them. */
  placeId: string | null;
  /** Rounded position, used to work out sunrise and sunset where you are. */
  lat?: number;
  lng?: number;
  /** For a fix away from every place: how far past the nearest place's edge it was, in metres. */
  edgeM?: number;
  /** The fix's accuracy radius, in metres. */
  accuracyM?: number;
}

/** Arriving at or leaving an indoor place, from sunlight's own geofences. */
export interface SunlightGeofenceEvent {
  ts: number;
  kind: 'enter' | 'exit';
  placeId: string;
}

/** Hourly sunshine from the weather service: mean W/m² on flat ground over the hour ending at `ts`. */
export interface SunlightWeatherHour {
  ts: number;
  wm2: number;
}

/** A lux-meter calibration that applies from `from` onwards (until the next step). */
export interface SunlightCalibrationStep {
  from: number;
  /** Multiplier on the weather estimate; 1 = as estimated. */
  factor: number;
}

export interface SunlightWeather {
  fetchedAt: number;
  lat: number;
  lng: number;
  hours: SunlightWeatherHour[];
  /** Calibration history attached in memory (never stored with the fetched weather). */
  calibration?: SunlightCalibrationStep[];
  /** Eye-level share history (how much of the light reaches your eyes), attached in memory like `calibration`. */
  eyeLevel?: SunlightCalibrationStep[];
}

export interface SunlightRange {
  start: number;
  end: number;
}

/** A stretch of time away from tracked places while the sun was up. */
export interface SunlightStretch extends SunlightRange {
  /** Estimated outdoor illuminance from the weather (open ground), if known; for a manual session, the lux you set. */
  lux?: number;
  /** Average light reaching your eyes (open-ground lux × the eye-level share in effect then), if known. */
  eyeLux?: number;
  /** Still going (you're out now and the sun is up). */
  ongoing: boolean;
  /** Started by hand (e.g. on a balcony) with a lux level you chose, not detected from your position. */
  manual?: boolean;
  /** A detected session whose times or light you changed by hand. */
  edited?: boolean;
}

/** A session you start and stop yourself, counted even while you're at a place that counts as indoors. */
export interface SunlightManualSession {
  start: number;
  /** Unset while it's running. */
  end?: number;
  /** Light where you sit (lux at your eyes). Unset = estimate from the weather like a detected session. */
  lux?: number;
  /** A detected session you edited (kept as a fixed session so later position checks can't change it). */
  edited?: boolean;
}

/** Outdoor detection switched off by hand from `start` until `until` (or until you resume sooner). */
export interface SunlightPause {
  start: number;
  /** For a pinned pause this is only a safety cap; it really ends when you leave the pin. */
  until: number;
  /** A temporary pin dropped where you paused; leaving its radius resumes counting and removes the pin. */
  pin?: { lat: number; lng: number };
}

/** The pause, and when it was last set or ended, so the newest of two saved copies wins. */
export interface SunlightPauseState {
  pause?: SunlightPause;
  pauseChangedAt?: number;
}

export interface SunlightDay {
  dayStart: number;
  /** Whether there's a position to work out the sun from (a saved place or a location check). */
  located: boolean;
  minutes: number;
  stretches: SunlightStretch[];
  sunrise?: number;
  sunset?: number;
  /** Sun up all day or down all day (far north or south). */
  polar?: 'day' | 'night';
  /** Minute-weighted average lux across the stretches, if the weather is known. */
  lux?: number;
  /** Light dose: eye-level lux × minutes summed over the stretches (0 where the weather is unknown). */
  luxMinutes: number;
}

/** A fine-grained position while Outside Mode is on, for drawing the day's path on the map. */
export interface SunlightTrailPoint {
  ts: number;
  lat: number;
  lng: number;
}
