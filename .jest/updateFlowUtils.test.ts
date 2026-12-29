import { shouldShowUpdatePill, stepAfterDownload, updateButtonState } from '../src/utils/update-flow-utils';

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

describe('updateButtonState', () => {
  it('uses one icon to check and another once ready to reload', () => {
    expect(updateButtonState('idle', false)).toMatchObject({ icon: 'cloud-download-outline', dot: false });
    expect(updateButtonState('idle', true)).toMatchObject({ icon: 'reload', dot: true });
    expect(updateButtonState('ready', true)).toMatchObject({ icon: 'reload', dot: true });
  });
  it('shows when there was nothing new or the check failed', () => {
    expect(updateButtonState('upToDate', false).icon).toBe('checkmark');
    expect(updateButtonState('error', false).icon).toBe('alert');
    // A failed restart keeps saying so, and a tap tries again
    expect(updateButtonState('error', true).icon).toBe('alert');
  });
  it('drops the dot while busy', () => {
    expect(updateButtonState('restarting', true)).toMatchObject({ label: 'Restarting…', dot: false });
  });
});
