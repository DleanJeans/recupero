import { SIDEBAR_SCREENS } from '../src/data/sidebar-screens';
import type { SavedPlace } from '../src/types/cue';
import { regionForPoints } from '../src/utils/places-region-utils';
import {
  clusterPins,
  formatHereSince,
  formatLastHere,
  formatPlaceDistance,
  formatPlaceDuration,
  getPlacesToShow,
  getPlaceWeek,
  sortPlacesByDistance,
} from '../src/utils/places-screen-utils';
import { defaultSidebarLayout, resolveSidebarLayout } from '../src/utils/sidebar-layout-utils';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const stay = (start: number, end: number, ongoing = false) => ({ placeId: 'a', start, end, ongoing });
const place = (id: string, lat: number, extra: Partial<SavedPlace> = {}): SavedPlace => ({
  id,
  name: id,
  lat,
  lng: 0,
  radiusM: 20,
  isHome: false,
  ...extra,
});

describe('places week', () => {
  it('splits an overnight stay over both days and counts it as one visit', () => {
    const week = getPlaceWeek([stay(at(24, 23), at(25, 1))], 'a', at(26, 12));
    expect(week.days).toEqual([0, 0, 0, 0, 60, 60, 0]);
    expect(week.totalMin).toBe(120);
    expect(week.visits).toBe(1);
  });

  it('counts a short step out as the same visit and keeps the running stay', () => {
    const week = getPlaceWeek([stay(at(26, 9), at(26, 10)), stay(at(26, 10, 5), at(26, 11), true)], 'a', at(26, 11));
    expect(week.visits).toBe(1);
    expect(week.hereSince).toBe(at(26, 10, 5));
    expect(week.lastLeft).toBe(at(26, 10));
  });

  it('drops days older than a week but remembers when you last left', () => {
    const week = getPlaceWeek([stay(at(10, 9), at(10, 10))], 'a', at(26, 12));
    expect(week.totalMin).toBe(0);
    expect(week.visits).toBe(0);
    expect(week.lastLeft).toBe(at(10, 10));
  });

  it('starts days at the day cut-off', () => {
    const week = getPlaceWeek([stay(at(26, 1), at(26, 2))], 'a', at(26, 12), 4);
    expect(week.days[5]).toBe(60);
    expect(week.days[6]).toBe(0);
  });
});

describe('places list and pins', () => {
  it('formats durations, distances and the last visit', () => {
    expect(formatPlaceDuration(45)).toBe('45m');
    expect(formatPlaceDuration(125)).toBe('2h 5m');
    expect(formatPlaceDuration(23 * 60 + 59)).toBe('23h 59m');
    expect(formatPlaceDuration(24 * 60 + 9)).toBe('1d');
    expect(formatPlaceDuration(140 * 60 + 9)).toBe('5d 20h');
    expect(formatPlaceDistance(263)).toBe('260 m');
    expect(formatPlaceDistance(1420)).toBe('1.4 km');
    expect(formatPlaceDistance(38_400)).toBe('38 km');
    expect(formatLastHere(at(25, 18, 5), at(26, 9))).toBe('Yesterday, 6:05 PM');
    expect(formatLastHere(at(12, 18), at(26, 9))).toBe('Dec 12');
  });

  it('names the day a stay started when it was not today', () => {
    // 12:51 AM with a 4 AM cut-off is still the day before
    const now = at(30, 0, 51);
    expect(formatHereSince(at(29, 23, 36), now, 4, false)).toBe('23:36');
    expect(formatHereSince(at(28, 23, 36), now, 4, false)).toBe('yesterday, 23:36');
    expect(formatHereSince(at(29, 2), now, 4, false)).toBe('yesterday, 02:00');
    expect(formatHereSince(at(27, 23, 36), now, 4, false)).toBe('Sun, 23:36');
    expect(formatHereSince(at(12, 18), now, 4, false)).toBe('Dec 12, 18:00');
  });

  it('lists the place you are at first, then the nearest', () => {
    const sorted = sortPlacesByDistance(
      [place('far', 2), place('near', 1), place('here', 3)],
      { lat: 0, lng: 0 },
      'here',
    );
    expect(sorted.map(item => item.id)).toEqual(['here', 'near', 'far']);
  });

  it('opens the map on nearby places, or on all of them when none is near', () => {
    const me = { lat: 0, lng: 0 };
    expect(getPlacesToShow([place('near', 0.01), place('far', 3)], me)).toHaveLength(2);
    expect(getPlacesToShow([place('far', 3)], me)).toEqual([place('far', 3)]);
    expect(regionForPoints([])).toBeNull();
  });

  it('joins pins that would overlap, except into the selected one', () => {
    const pins = [place('a', 0), place('b', 0.0001), place('c', 1)];
    expect(clusterPins(pins, 10).map(cluster => cluster.items.length)).toEqual([2, 1]);
    expect(clusterPins(pins, 10, 'a').map(cluster => cluster.items.map(item => item.id))).toEqual([['a'], ['c']]);
    expect(clusterPins(pins, 0.1).map(cluster => cluster.items.length)).toEqual([1, 1, 1]);
  });
});

describe('Places on the sidebar', () => {
  it('shows by default, also on a sidebar that had the old list hidden', () => {
    const sections = [{ id: 'habit', name: 'Habit loop' }];
    expect(defaultSidebarLayout(SIDEBAR_SCREENS, sections).hidden).not.toContain('places-map');
    const layout = resolveSidebarLayout(
      { sections: [{ ...sections[0], items: ['cues'] }], hidden: ['places'] },
      SIDEBAR_SCREENS,
      sections,
    );
    expect(layout.sections[0].items).toContain('places-map');
    expect(layout.hidden).not.toContain('places-map');
  });
});
