// @ts-nocheck - uses node fs/path, whose typings are present in CI but not in every setup
const fs = require('fs');
const path = require('path');

const read = file => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');

/** REC-167: rows of tab buttons stretched across the whole of a wide window. */
describe('tab rows in landscape', () => {
  it('can be only as wide as their labels', () => {
    for (const file of ['components/segmented-control.tsx', 'components/cues/cue-segmented-control.tsx']) {
      const source = read(file);
      expect(source).toContain('useIsLandscape()');
      expect(source).toContain('fitted ? segmentStyles.fitItem : segmentStyles.fill');
    }
    for (const file of ['components/icon-tabs.tsx', 'screens/meal-batch-form-screen/components/meal-form-tabs.tsx'])
      expect(read(file)).toContain('useIsLandscape()');
  });

  it('is turned on for the rows on the Map, Fridge and Health screens', () => {
    const fitted = file => read(file).split(/^\s+fit$/m).length - 1;
    expect(fitted('screens/social-screen/components/people-map.tsx')).toBe(2);
    expect(fitted('screens/fridge-screen/index.tsx')).toBe(1);
    expect(fitted('screens/health-screen/index.tsx')).toBe(2);
  });
});
