import { getEscapeAction } from '../src/utils/web-escape-utils';

const base = { handled: false, overlayOpen: false, typing: false, canGoBack: true };

describe('getEscapeAction', () => {
  it('goes back on a pushed screen', () => expect(getEscapeAction(base)).toBe('back'));
  it('does nothing at a root screen', () => expect(getEscapeAction({ ...base, canGoBack: false })).toBe('ignore'));
  it('lets an open dialog close first', () => expect(getEscapeAction({ ...base, overlayOpen: true })).toBe('ignore'));
  it('lets an already handled key be', () => expect(getEscapeAction({ ...base, handled: true })).toBe('ignore'));
  it('blurs a text field before going back', () => expect(getEscapeAction({ ...base, typing: true })).toBe('blur'));
});
