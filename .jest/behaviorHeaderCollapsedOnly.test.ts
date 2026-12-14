// @ts-nocheck - uses node fs/path, whose typings are present in CI but not in every setup
const fs = require('fs');
const path = require('path');

/** REC-35: the behavior screen's stats card only has the compact chip row. No expanded view, no
 *  expand/collapse arrow, and no saved "expanded" setting. */
const SRC = path.join(__dirname, '..', 'src');
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), 'utf8');

describe('Behavior header stats card is collapsed only', () => {
  const header = read('screens/components/behavior-header.tsx');

  it('has no expand/collapse arrow or toggle', () => {
    expect(header).not.toMatch(/chevron-(up|down)/);
    expect(header).not.toMatch(/setExpanded|behaviorHeaderExpanded/);
    expect(header).not.toMatch(/habit details/i);
  });

  it('has no expanded view', () => {
    expect(header).not.toMatch(/key="expanded"/);
    expect(header).not.toMatch(/<XPBar\b/);
    expect(header).not.toMatch(/'Last logged'/);
  });

  it('still renders the compact chips', () => {
    expect(header).toMatch(/<XpChip\b/);
    expect(header).toMatch(/variant="pill"/);
  });

  it('dropped the saved expanded setting', () => {
    expect(read('store/settings-store.ts')).not.toMatch(/behaviorHeaderExpanded/);
  });
});
