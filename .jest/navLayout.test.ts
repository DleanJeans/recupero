import {
  dragSidebarWidth,
  getNavLayout,
  getSidebarButtonSpot,
  isSearchShortcut,
  RAIL_WIDTH,
  SIDEBAR_DEFAULT_WIDTH,
  settleSidebarWidth,
  shouldShowSideNav,
  sidebarShowsLabels,
  sideNavWidth,
  timerPillInSidebar,
} from '../src/utils/nav-layout-utils';

describe('getNavLayout', () => {
  it('keeps the bottom tab bar on phones in portrait', () => {
    expect(getNavLayout(390, 844)).toBe('phone');
    expect(getNavLayout(430, 932)).toBe('phone');
  });
  it('keeps the bottom tab bar on narrow windows', () => {
    expect(getNavLayout(599, 400)).toBe('phone');
    expect(getNavLayout(412, 915)).toBe('phone');
  });
  it('uses the icon rail in phone landscape and small wide windows', () => {
    expect(getNavLayout(844, 390)).toBe('rail');
    expect(getNavLayout(1024, 700)).toBe('rail');
    expect(getNavLayout(600, 900)).toBe('rail');
    expect(getNavLayout(820, 1180)).toBe('rail');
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

describe('sidebar resizing', () => {
  it('follows the drag between the rail and the max width', () => {
    expect(dragSidebarWidth(232, 40)).toBe(272);
    expect(dragSidebarWidth(232, -500)).toBe(RAIL_WIDTH);
    expect(dragSidebarWidth(232, 500)).toBe(360);
  });
  it('snaps to the icon rail when dragged narrow', () => {
    expect(settleSidebarWidth(100)).toBe(RAIL_WIDTH);
    expect(sidebarShowsLabels(RAIL_WIDTH)).toBe(false);
  });
  it('keeps a labelled sidebar at least wide enough for its labels', () => {
    expect(settleSidebarWidth(150)).toBe(180);
    expect(settleSidebarWidth(250.6)).toBe(251);
    expect(settleSidebarWidth(999)).toBe(360);
    expect(sidebarShowsLabels(180)).toBe(true);
  });
  it('falls back to the default for a broken saved value', () => {
    expect(settleSidebarWidth(Number('abc'))).toBe(SIDEBAR_DEFAULT_WIDTH);
  });
});

const SHOWN = { alwaysShow: true, open: true };

describe('hidden sidebar (REC-106)', () => {
  it('stays away until it is opened, or always shown on the phone', () => {
    const hidden = { alwaysShow: false, open: false };
    for (const layout of ['phone', 'rail', 'sidebar'] as const) {
      expect(shouldShowSideNav(layout, true, true, hidden)).toBe(false);
    }
    expect(shouldShowSideNav('phone', true, true, { alwaysShow: false, open: true })).toBe(false);
    expect(shouldShowSideNav('sidebar', true, true, { alwaysShow: true, open: false })).toBe(false);
  });
  it('has its button on the side the panel comes from', () => {
    expect(getSidebarButtonSpot('phone', true, false, 'left')).toBe('start');
    expect(getSidebarButtonSpot('phone', true, false, 'right')).toBe('end');
    expect(getSidebarButtonSpot('sidebar', true, true, 'right')).toBe('start');
  });
  it('has no button on logs and forms, or beside the rail', () => {
    expect(getSidebarButtonSpot('phone', false, false, 'left')).toBeUndefined();
    expect(getSidebarButtonSpot('phone', true, true, 'left')).toBeUndefined();
  });
  it('floats the timer over the page while the sidebar is hidden', () => {
    expect(timerPillInSidebar('sidebar', true, false)).toBe(false);
  });
});

describe('shouldShowSideNav', () => {
  it('keeps the sidebar beside every screen on the web', () => {
    expect(shouldShowSideNav('sidebar', false, true, SHOWN)).toBe(true);
    expect(shouldShowSideNav('rail', false, true, SHOWN)).toBe(true);
    expect(shouldShowSideNav('sidebar', true, true, SHOWN)).toBe(true);
  });
  it('shows the rail only beside the main tabs on the phone', () => {
    expect(shouldShowSideNav('rail', true, false, SHOWN)).toBe(true);
    expect(shouldShowSideNav('rail', false, false, SHOWN)).toBe(false);
  });
  it('leaves logs and forms the full width on the phone and in narrow browser windows', () => {
    expect(shouldShowSideNav('phone', true, false, SHOWN)).toBe(true);
    expect(shouldShowSideNav('phone', true, true, SHOWN)).toBe(true);
    expect(shouldShowSideNav('phone', false, false, SHOWN)).toBe(false);
    expect(shouldShowSideNav('phone', false, true, SHOWN)).toBe(false);
  });
});

describe('timerPillInSidebar', () => {
  it('moves the timer into the sidebar and rail on the web', () => {
    expect(timerPillInSidebar('sidebar', true, true)).toBe(true);
    expect(timerPillInSidebar('rail', true, true)).toBe(true);
  });
  it('keeps the floating pill on phones and narrow windows', () => {
    expect(timerPillInSidebar('phone', true, true)).toBe(false);
    expect(timerPillInSidebar('rail', false, true)).toBe(false);
  });
});

describe('sideNavWidth (REC-92)', () => {
  it('is 0 when no side nav shows', () => {
    expect(sideNavWidth('phone', false, 232)).toBe(0);
    expect(sideNavWidth('sidebar', false, 232)).toBe(0);
  });
  it('is slimmer on the phone without names (REC-106)', () => {
    expect(sideNavWidth('phone', true, 232)).toBe(60);
    expect(sideNavWidth('phone', true, 232, false)).toBe(52);
  });
  it('is the rail width or the dragged sidebar width', () => {
    expect(sideNavWidth('rail', true, 232)).toBe(RAIL_WIDTH);
    expect(sideNavWidth('sidebar', true, 300)).toBe(300);
  });
});
