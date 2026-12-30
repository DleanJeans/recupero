// @ts-nocheck - uses node fs/path, whose typings are present in CI but not in every setup
const fs = require('fs');
const path = require('path');

/** The icon picker's tabs share a narrow header, where "Emoji" and "Image" once broke mid-word. */
describe('segmented control labels', () => {
  it('stay on one line and shrink to fit', () => {
    const source = fs.readFileSync(path.join(__dirname, '../src/components/cues/cue-segmented-control.tsx'), 'utf8');
    expect(source).toContain('numberOfLines={1}');
    expect(source).toContain('adjustsFontSizeToFit');
  });
});
