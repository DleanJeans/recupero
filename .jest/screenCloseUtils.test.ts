import { getSlideCloseStep } from '../src/utils/screen-close-utils';

const base = { actionType: 'GO_BACK', focused: true, leaving: false, slidAway: false };

describe('getSlideCloseStep', () => {
  it('slides first, then ignores a second back tap until the slide ends', () => {
    expect(getSlideCloseStep(base)).toBe('slide');
    expect(getSlideCloseStep({ ...base, leaving: true })).toBe('ignore');
    expect(getSlideCloseStep({ ...base, leaving: true, actionType: 'POP' })).toBe('ignore');
    expect(getSlideCloseStep({ ...base, leaving: true, slidAway: true })).toBe('pass');
  });

  it('lets other removals through', () => {
    expect(getSlideCloseStep({ ...base, focused: false })).toBe('pass');
    expect(getSlideCloseStep({ ...base, leaving: true, actionType: 'RESET' })).toBe('pass');
  });
});
