import { getNavLayout, isSearchShortcut } from '../src/utils/nav-layout-utils';

describe('getNavLayout', () => {
  it('keeps the bottom tab bar on phones in portrait', () => {
    expect(getNavLayout(390, 844)).toBe('bottom');
    expect(getNavLayout(430, 932)).toBe('bottom');
  });
  it('keeps the bottom tab bar on tall tablets and narrow windows', () => {
    expect(getNavLayout(820, 1180)).toBe('bottom');
    expect(getNavLayout(650, 400)).toBe('bottom');
  });
  it('uses the icon rail in phone landscape and small wide windows', () => {
    expect(getNavLayout(844, 390)).toBe('rail');
    expect(getNavLayout(1024, 700)).toBe('rail');
  });
  it('uses the sidebar on desktop widths', () => {
    expect(getNavLayout(1100, 700)).toBe('sidebar');
    expect(getNavLayout(1440, 900)).toBe('sidebar');
    expect(getNavLayout(1200, 1300)).toBe('sidebar');
  });
});

describe('isSearchShortcut', () => {
  it('fires on a plain slash outside text fields', () => {
    expect(isSearchShortcut({ key: '/' }, 'BODY', false)).toBe(true);
    expect(isSearchShortcut({ key: '/' }, 'DIV', false)).toBe(true);
  });
  it('ignores a slash typed into a field', () => {
    expect(isSearchShortcut({ key: '/' }, 'INPUT', false)).toBe(false);
    expect(isSearchShortcut({ key: '/' }, 'textarea', false)).toBe(false);
    expect(isSearchShortcut({ key: '/' }, 'DIV', true)).toBe(false);
  });
  it('ignores other keys and modifier combos', () => {
    expect(isSearchShortcut({ key: 'a' }, 'BODY', false)).toBe(false);
    expect(isSearchShortcut({ key: '/', ctrlKey: true }, 'BODY', false)).toBe(false);
    expect(isSearchShortcut({ key: '/', metaKey: true }, 'BODY', false)).toBe(false);
  });
});
