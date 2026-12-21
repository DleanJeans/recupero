import { SLIDE_UP_SCREEN_OPTIONS } from '../src/utils/slide-up-screen-options';

describe('SLIDE_UP_SCREEN_OPTIONS', () => {
  it('leaves the slide to ScreenFrame', () => {
    expect(SLIDE_UP_SCREEN_OPTIONS.animation).toBe('none');
  });

  it('keeps the screen it was opened from visible behind the sliding frame (no white flash)', () => {
    expect(SLIDE_UP_SCREEN_OPTIONS.presentation).toBe('transparentModal');
    expect(SLIDE_UP_SCREEN_OPTIONS.contentStyle.backgroundColor).toBe('transparent');
  });
});
