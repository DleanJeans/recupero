import { useMemo } from 'react';
import { useCuesStore } from '../store/cues-store';
import { usePeopleStore } from '../store/people-store';
import { useSunlightStore } from '../store/sunlight-store';
import '../utils/home-stay-source';
import { type HomeStay, readHomeStays } from '../utils/home-stay-utils';

/** Your stays at people's homes up to `now`. */
export function useHomeStays(now: number): HomeStay[] {
  const people = usePeopleStore(state => state.people);
  const places = useCuesStore(state => state.places);
  const enabled = useSunlightStore(state => state.enabled);
  const events = useSunlightStore(state => state.events);
  const samples = useSunlightStore(state => state.samples);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the reader takes these from the stores itself
  return useMemo(() => readHomeStays(now), [now, people, places, enabled, events, samples]);
}
