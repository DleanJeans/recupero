import type { SunlightGeofenceEvent, SunlightPresenceSample } from '../src/types/sunlight';
import { isSunlightExitNews } from '../src/utils/sunlight-utils';

const at = (
  ts: number,
  placeId: string | null,
  extra: Partial<SunlightPresenceSample> = {},
): SunlightPresenceSample => ({
  ts,
  placeId,
  ...extra,
});
const event = (ts: number, kind: 'enter' | 'exit', placeId: string): SunlightGeofenceEvent => ({ ts, kind, placeId });

describe('isSunlightExitNews', () => {
  it('keeps a leave when nothing is known yet', () => {
    expect(isSunlightExitNews('home', [], [])).toBe(true);
  });

  it('keeps a leave from the place the last GPS check found you at', () => {
    expect(isSunlightExitNews('home', [], [at(1, 'home')])).toBe(true);
  });

  it('keeps a leave after arriving there', () => {
    expect(isSunlightExitNews('gym', [event(2, 'enter', 'gym')], [at(1, 'home')])).toBe(true);
  });

  it('drops a leave for a place the last check found you away from (another city)', () => {
    expect(isSunlightExitNews('home', [], [at(1, 'home'), at(2, null, { edgeM: 90_000, accuracyM: 20 })])).toBe(false);
  });

  it('drops a leave for a place while the last check found you at another place', () => {
    expect(isSunlightExitNews('gym', [], [at(1, 'home')])).toBe(false);
  });

  it('drops a repeated leave', () => {
    expect(isSunlightExitNews('home', [event(1, 'enter', 'home'), event(2, 'exit', 'home')], [])).toBe(false);
  });

  it('lets only the first of a burst through once its GPS check saw you away', () => {
    const samples = [at(1, 'home')];
    expect(isSunlightExitNews('home', [], samples)).toBe(true);
    // The GPS check for that first leave records you away from every place.
    samples.push(at(2, null, { edgeM: 5_000, accuracyM: 10 }));
    for (const place of ['gym', 'cafe', 'shop']) expect(isSunlightExitNews(place, [], samples)).toBe(false);
  });

  it('ignores a borderline away check that could be GPS wobble indoors', () => {
    expect(isSunlightExitNews('home', [], [at(1, 'home'), at(2, null, { edgeM: 10, accuracyM: 20 })])).toBe(true);
  });
});
