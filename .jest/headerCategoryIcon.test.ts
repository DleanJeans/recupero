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
