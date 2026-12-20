import { readFileSync } from 'fs';
import { join } from 'path';

const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('behaviour bottom action bar layout (REC-77)', () => {
  const actions = read('src/screens/behavior-screen/components/behavior-actions.tsx');
  const split = read('src/screens/components/split-log-button.tsx');

  it('keeps Ride it out on its own full-width line', () => {
    expect(actions).toMatch(/rideOutLabel\}\s*numberOfLines=\{1\}/);
    expect(actions).toMatch(/rideOut: \{\s*flexGrow: 0,\s*flexShrink: 0,\s*flexBasis: '100%'/);
  });

  it('gives the Log split button a minimum width so its label is not clipped', () => {
    expect(actions).toMatch(/split: \{\s*flex: 1,\s*minWidth: 120/);
  });

  it('keeps the split button label on one line and its end segment fixed', () => {
    expect(split).toMatch(/styles\.label\}\s*numberOfLines=\{1\}/);
    expect(split).toMatch(/width: 52,\s*flexShrink: 0/);
  });
});
