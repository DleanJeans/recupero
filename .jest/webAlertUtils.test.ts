import { needsWebConfirm, pickWebAlertButton, webAlertText } from '../src/utils/web-alert-utils';

const cancel = { text: 'Cancel', style: 'cancel' as const };
const discard = { text: 'Discard', style: 'destructive' as const };
const keep = { text: 'Keep' };

describe('pickWebAlertButton', () => {
  it('runs the destructive button on OK and Cancel otherwise', () => {
    expect(pickWebAlertButton([cancel, discard], true)).toBe(discard);
    expect(pickWebAlertButton([cancel, discard], false)).toBe(cancel);
  });
  it('falls back to the first non-cancel button', () => {
    expect(pickWebAlertButton([cancel, keep], true)).toBe(keep);
  });
  it('does nothing when there is no matching button', () => {
    expect(pickWebAlertButton([discard], false)).toBeUndefined();
    expect(pickWebAlertButton(undefined, true)).toBeUndefined();
  });
});

describe('needsWebConfirm', () => {
  it('asks only when there is a choice', () => {
    expect(needsWebConfirm([cancel, discard])).toBe(true);
    expect(needsWebConfirm([keep])).toBe(false);
    expect(needsWebConfirm(undefined)).toBe(false);
  });
});

describe('webAlertText', () => {
  it('puts the message under the title', () => {
    expect(webAlertText('Discard timer?', 'Not logged.')).toBe('Discard timer?\n\nNot logged.');
    expect(webAlertText('Saved')).toBe('Saved');
  });
});
