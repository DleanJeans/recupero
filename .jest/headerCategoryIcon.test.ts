import { readFileSync } from 'fs';

const read = (p: string) => readFileSync(p, 'utf8');

describe('behavior header category icon', () => {
  it('renders the category icon beside the title, not inside its Text', () => {
    const summary = read('src/components/behavior-summary.tsx');
    expect(summary).toMatch(/trailing=\{[\s\S]*?<CategoryEmoji/);
    const title = read('src/components/auto-fit-header-title.tsx');
    expect(title).toContain('trailing');
  });
});

describe('Behavior Details header category icon', () => {
  it('draws the category icon with AppIcon on the title line', () => {
    const src = readFileSync('src/screens/components/behavior-header.tsx', 'utf8');
    expect(src).toContain('<AppIcon');
    expect(src).not.toContain('iconText(category.emoji)');
  });
});
