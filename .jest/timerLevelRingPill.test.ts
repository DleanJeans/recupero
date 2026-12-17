import { readFileSync } from 'fs';
import { join } from 'path';

describe('TimerLevelRing rank pill', () => {
  it('centers the rank pill (RankPill defaults to alignSelf flex-start)', () => {
    const src = readFileSync(join(__dirname, '../src/screens/timer-screen/components/timer-level-ring.tsx'), 'utf8');
    expect(src).toMatch(/<RankPill[^>]*style=\{styles\.pill\}/s);
    expect(src).toMatch(/pill:\s*\{\s*alignSelf:\s*'center'/);
  });
});
