/** One day's Cardio minutes, as synced between devices (`id` is the date). */
export interface CardioDay {
  id: string;
  minutes: number;
}

/** The days as synced items, oldest first. Unchanged days keep their object, so sync skips them. */
export function toCardioDays(
  azmByDay: Readonly<Record<string, number>>,
  previous: readonly CardioDay[] = [],
): CardioDay[] {
  const old = new Map(previous.map(day => [day.id, day]));
  return Object.keys(azmByDay)
    .sort()
    .map(id => (old.get(id)?.minutes === azmByDay[id] ? (old.get(id) as CardioDay) : { id, minutes: azmByDay[id] }));
}

/** Synced days with this device's own on top. */
export function withSyncedCardio(
  azmByDay: Readonly<Record<string, number>>,
  synced: readonly CardioDay[] | undefined,
): Record<string, number> {
  return { ...Object.fromEntries((synced ?? []).map(day => [day.id, day.minutes])), ...azmByDay };
}
