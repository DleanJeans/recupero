import { shouldShowUpdatePill, stepAfterDownload } from '../src/utils/update-flow-utils';

describe('shouldShowUpdatePill', () => {
  it('stays hidden on the phone unless turned on', () => {
    expect(shouldShowUpdatePill(true, false, false)).toBe(false);
    expect(shouldShowUpdatePill(true, true, false)).toBe(true);
  });
  it('always shows on web once ready', () => {
    expect(shouldShowUpdatePill(true, false, true)).toBe(true);
  });
  it('never shows with nothing to apply', () => {
    expect(shouldShowUpdatePill(false, true, false)).toBe(false);
    expect(shouldShowUpdatePill(false, true, true)).toBe(false);
  });
});

describe('stepAfterDownload', () => {
  it('waits for the next launch when asked to', () => {
    expect(stepAfterDownload(true)).toBe('ready');
    expect(stepAfterDownload(false)).toBe('restarting');
  });
});
