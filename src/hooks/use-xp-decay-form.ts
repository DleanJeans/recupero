import { useEffect, useRef, useState } from 'react';
import type { DurationUnit } from '../components/duration-input';
import type { BehaviorEntry, XpDecayUnit } from '../types/behavior';

const DECAY_UNITS: DurationUnit[] = ['hours', 'days', 'weeks', 'months'];

interface UseXPDecayFormResult {
  enabled: boolean;
  every: number;
  unit: DurationUnit;
  periodLength: number;
  /** Judge each period by logged hours instead of log count. */
  byDuration: boolean;
  /** 0 = no faster decay after the first missed period. */
  thenEvery: number;
  thenUnit: 'days' | 'weeks';
  handleChangeThenEvery: (every: number) => void;
  handleThenUnitChange: (unit: DurationUnit) => void;
  xpDecayChanged: boolean;
  handleToggle: () => void;
  handleChangeEvery: (every: number) => void;
  handleChangePeriodLength: (length: number) => void;
  handleToggleByDuration: () => void;
  /** Logged hours can't be judged without durations: falls back to 1 log per period, and back again. */
  handleTrackDurationChange: (trackDuration: boolean) => void;
  handleUnitChange: (unit: DurationUnit) => void;
  /** Serialized form value to pass to addBehavior / updateBehavior. */
  serialized: BehaviorEntry['xpDecay'];
}

/** Encapsulates the opt-in XP-decay sub-form for the Behavior form:
 *  toggle, `every` value + unit, dirty-check, and serialization. */
export function useXPDecayForm(behavior: BehaviorEntry | undefined, isEdit: boolean): UseXPDecayFormResult {
  const [enabled, setEnabled] = useState<boolean>(!!behavior?.xpDecay);
  const [every, setEvery] = useState(() => behavior?.xpDecay?.every ?? 1);
  const [unit, setUnit] = useState<DurationUnit>(() => behavior?.xpDecay?.unit ?? 'days');
  const [periodLength, setPeriodLength] = useState(() => behavior?.xpDecay?.periodLength ?? 1);
  const [byDuration, setByDuration] = useState(() => behavior?.xpDecay?.countBy === 'duration');
  const [thenEvery, setThenEvery] = useState(() => behavior?.xpDecay?.thenEvery ?? 0);
  const [thenUnit, setThenUnit] = useState<'days' | 'weeks'>(() => behavior?.xpDecay?.thenUnit ?? 'days');
  const hoursTarget = useRef<number | undefined>(undefined);
  /** The hours target as typed before "Count logged hours" was unticked, restored when it's ticked again. */
  const untickedHours = useRef<number | undefined>(undefined);
  const skipInitialHydration = useRef(behavior != null);

  // Hydrate from the behavior whenever it changes (e.g. on edit mount).
  useEffect(() => {
    if (!behavior) return;
    if (skipInitialHydration.current) {
      skipInitialHydration.current = false;
      return;
    }
    if (!behavior.xpDecay) {
      setEnabled(false);
      setEvery(1);
      setUnit('days');
      setPeriodLength(1);
      setByDuration(false);
      setThenEvery(0);
      setThenUnit('days');
      return;
    }
    setEnabled(true);
    setUnit(behavior.xpDecay.unit);
    setEvery(behavior.xpDecay.every);
    setPeriodLength(behavior.xpDecay.periodLength ?? 1);
    setByDuration(behavior.xpDecay.countBy === 'duration');
    setThenEvery(behavior.xpDecay.thenEvery ?? 0);
    setThenUnit(behavior.xpDecay.thenUnit ?? 'days');
  }, [behavior]);

  const handleToggle = () => {
    setEnabled(prev => {
      const next = !prev;
      if (next && every === 0) {
        // Reasonable default the first time the user enables decay.
        setEvery(1);
        setUnit('days');
      }
      return next;
    });
  };

  const handleUnitChange = (newUnit: DurationUnit) => {
    if (!DECAY_UNITS.includes(newUnit)) return;
    setUnit(newUnit);
  };

  const handleChangeEvery = (value: number) => {
    setEvery(Math.max(0, value));
  };

  const handleTrackDurationChange = (trackDuration: boolean) => {
    if (!trackDuration && byDuration) {
      hoursTarget.current = every;
      setByDuration(false);
      setEvery(1);
    } else if (trackDuration && hoursTarget.current != null) {
      setByDuration(true);
      setEvery(hoursTarget.current);
      hoursTarget.current = undefined;
    }
  };

  const length = Math.max(1, Math.round(periodLength));
  const durationMode = byDuration && unit !== 'hours';
  const serialized: BehaviorEntry['xpDecay'] = enabled
    ? {
        every: durationMode ? Math.max(0.1, Math.round(every * 10) / 10) : Math.max(1, Math.round(every)),
        unit: unit as XpDecayUnit,
        ...(unit !== 'hours' && length > 1 ? { periodLength: length } : {}),
        ...(durationMode ? { countBy: 'duration' as const } : {}),
        ...(unit !== 'hours' && !durationMode && thenEvery >= 1 ? { thenEvery: Math.round(thenEvery), thenUnit } : {}),
      }
    : undefined;

  const xpDecayChanged =
    isEdit && behavior ? JSON.stringify(behavior.xpDecay ?? null) !== JSON.stringify(serialized ?? null) : false;

  return {
    enabled,
    every,
    unit,
    periodLength,
    byDuration,
    xpDecayChanged,
    handleToggle,
    handleChangeEvery,
    handleChangePeriodLength: (value: number) => setPeriodLength(Math.max(0, value)),
    handleToggleByDuration: () => {
      if (byDuration) {
        // Counts are whole numbers: show what would be saved.
        untickedHours.current = every;
        setEvery(every > 0 ? Math.max(1, Math.round(every)) : 1);
      } else if (untickedHours.current != null) setEvery(untickedHours.current);
      setByDuration(!byDuration);
    },
    handleTrackDurationChange,
    handleUnitChange,
    thenEvery,
    thenUnit,
    handleChangeThenEvery: (value: number) => setThenEvery(Math.max(0, Math.floor(value))),
    handleThenUnitChange: (value: DurationUnit) => {
      if (value === 'days' || value === 'weeks') setThenUnit(value);
    },
    serialized,
  };
}
