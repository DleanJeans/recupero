import {
  getSlideUpScreenOptions,
  SLIDE_UP_SCREEN_OPTIONS,
  screenFrameSlides,
} from '../src/utils/slide-up-screen-options';

describe('SLIDE_UP_SCREEN_OPTIONS', () => {
  it('leaves the slide to ScreenFrame', () => {
    expect(SLIDE_UP_SCREEN_OPTIONS.animation).toBe('none');
  });

  it('keeps the screen it was opened from visible behind the sliding frame (no white flash)', () => {
    expect(SLIDE_UP_SCREEN_OPTIONS.presentation).toBe('transparentModal');
    expect(SLIDE_UP_SCREEN_OPTIONS.contentStyle.backgroundColor).toBe('transparent');
  });
});

describe('on iPhone', () => {
  it('pushes these screens normally, so the sidebar can open and swipe back works', () => {
    const options = getSlideUpScreenOptions('ios');
    expect(options.presentation).toBeUndefined();
    expect(options.animation).toBeUndefined();
    expect(options.fullScreenGestureEnabled).toBe(false);
    expect(screenFrameSlides('ios')).toBe(false);
  });

  it('leaves Android and web as they were', () => {
    for (const os of ['android', 'web']) {
      expect(getSlideUpScreenOptions(os)).toBe(SLIDE_UP_SCREEN_OPTIONS);
      expect(screenFrameSlides(os)).toBe(true);
    }
  });
});
