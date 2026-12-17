import { readFileSync } from 'fs';

describe('timer level ring rank pill', () => {
  it('puts the rank pill in the next-rank row, not loose in the centred column', () => {
    const src = readFileSync('src/screens/timer-screen/components/timer-level-ring.tsx', 'utf8');
    const row = src.slice(src.indexOf('styles.etaRow'), src.indexOf('startTimestamp != null'));
    expect(row).toContain('<RankPill');
    expect(src.slice(0, src.indexOf('styles.etaRow'))).not.toContain('<RankPill\n          level');
  });
});
