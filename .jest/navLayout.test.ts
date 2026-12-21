import {
  dragSidebarWidth,
  getNavLayout,
  isSearchShortcut,
  RAIL_WIDTH,
  SIDEBAR_DEFAULT_WIDTH,
  settleSidebarWidth,
  shouldOpenNavTab,
  shouldShowSideNav,
  sidebarShowsLabels,
  sideNavWidth,
  timerPillInSidebar,
} from '../src/utils/nav-layout-utils';

describe('getNavLayout', () => {
  it('keeps the bottom tab bar on phones in portrait', () => {
    expect(getNavLayout(390, 844)).toBe('bottom');
    expect(getNavLayout(430, 932)).toBe('bottom');
  });
  it('keeps the bottom tab bar on narrow windows', () => {
    expect(getNavLayout(599, 400)).toBe('bottom');
    expect(getNavLayout(412, 915)).toBe('bottom');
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

describe('shouldShowSideNav', () => {
  it('keeps the sidebar beside every screen on the web', () => {
    expect(shouldShowSideNav('sidebar', false, true)).toBe(true);
    expect(shouldShowSideNav('rail', false, true)).toBe(true);
    expect(shouldShowSideNav('sidebar', true, true)).toBe(true);
  });
  it('shows the rail only beside the main tabs on the phone', () => {
    expect(shouldShowSideNav('rail', true, false)).toBe(true);
    expect(shouldShowSideNav('rail', false, false)).toBe(false);
  });
  it('never shows it with the bottom tab bar', () => {
    expect(shouldShowSideNav('bottom', true, true)).toBe(false);
    expect(shouldShowSideNav('bottom', false, true)).toBe(false);
  });
});

describe('shouldOpenNavTab', () => {
  it('opens the highlighted tab when a detail screen is showing beside the sidebar', () => {
    expect(shouldOpenNavTab(true, false)).toBe(true);
  });
  it('ignores the tab that is already showing', () => {
    expect(shouldOpenNavTab(true, true)).toBe(false);
    expect(shouldOpenNavTab(false, true)).toBe(true);
  });
});

describe('timerPillInSidebar', () => {
  it('moves the timer into the sidebar and rail on the web', () => {
    expect(timerPillInSidebar('sidebar', true)).toBe(true);
    expect(timerPillInSidebar('rail', true)).toBe(true);
  });
  it('keeps the floating pill on phones and narrow windows', () => {
    expect(timerPillInSidebar('bottom', true)).toBe(false);
    expect(timerPillInSidebar('rail', false)).toBe(false);
  });
});

describe('sideNavWidth (REC-92)', () => {
  it('is 0 when no side nav shows', () => {
    expect(sideNavWidth('bottom', false, 232)).toBe(0);
    expect(sideNavWidth('sidebar', false, 232)).toBe(0);
    expect(sideNavWidth('bottom', true, 232)).toBe(0);
  });
  it('is the rail width or the dragged sidebar width', () => {
    expect(sideNavWidth('rail', true, 232)).toBe(RAIL_WIDTH);
    expect(sideNavWidth('sidebar', true, 300)).toBe(300);
  });
});
