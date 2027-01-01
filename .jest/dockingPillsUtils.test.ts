import { shouldDockPills } from '../src/utils/docking-pills-utils';

describe('shouldDockPills', () => {
  it('slides the pills down while the buttons are collapsed', () => {
    expect(shouldDockPills(true, false)).toBe(true);
    expect(shouldDockPills(false, false)).toBe(false);
  });

  it('never slides a rest timer under the buttons', () => {
    expect(shouldDockPills(true, true)).toBe(false);
  });
});
