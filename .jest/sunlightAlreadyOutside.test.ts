import { applyAlreadyOutside, describeSunlightFix } from '../src/utils/sunlight-utils';

// 1 degree of latitude ≈ 111 km, so 0.0005° ≈ 55 m.
const home = { id: 'home', lat: 10, lng: 106, radiusM: 100 + 50 };
const override = { since: 1000, placeIds: ['home'] };
const at = (metres: number) => ({ lat: 10 + metres / 111_000, lng: 106 });
const apply = (metres: number, active: typeof override | null = override) => {
  const point = at(metres);
  return applyAlreadyOutside(describeSunlightFix([home], point, 10), point, [home], active, 50);
};

describe('applyAlreadyOutside', () => {
  it('leaves fixes alone when it is off', () => {
    const result = apply(120, null);
    expect(result.fix.placeId).toBe('home');
    expect(result.ended).toBe(false);
  });
  it('counts a fix between the arrival and exit radius as away', () => {
    const result = apply(120);
    expect(result.fix.placeId).toBeNull();
    expect(result.ended).toBe(false);
  });
  it('ends once you are back inside the arrival radius', () => {
    const result = apply(60);
    expect(result.fix.placeId).toBe('home');
    expect(result.ended).toBe(true);
  });
  it('ends once you are clear of the exit radius', () => {
    const result = apply(400);
    expect(result.fix.placeId).toBeNull();
    expect(result.ended).toBe(true);
  });
  it('ends when the fix is at a different place than the one you left', () => {
    const point = at(120);
    const result = applyAlreadyOutside(
      describeSunlightFix([home], point, 10),
      point,
      [home],
      { since: 1, placeIds: ['work'] },
      50,
    );
    expect(result.ended).toBe(true);
  });
});
