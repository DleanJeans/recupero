import { readFileSync } from 'fs';
import { join } from 'path';

const item = readFileSync(
  join(__dirname, '..', 'src/screens/behavior-screen/components/behavior-log-item.tsx'),
  'utf8',
);

describe('log card time row (REC-144)', () => {
  // A wrapping row sized to its own content can drop the duration a line from pixel rounding alone.
  it('fills the space beside the XP instead of sizing to its content', () => {
    expect(item).toMatch(/timeContent: \{[^}]*\bflex: 1,[^}]*flexWrap: 'wrap'/);
  });
});
