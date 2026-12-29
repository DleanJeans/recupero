import {
  DEFAULT_SIDEBAR_SECTIONS,
  getActiveSidebarId,
  getSidebarScreen,
  isSidebarRoute,
  SIDEBAR_SCREENS,
} from '../src/data/sidebar-screens';
import type { SidebarLayout } from '../src/types/sidebar';
import { DEVICE_ONLY_FIELDS, SYNCED_KEYS } from '../src/utils/cloud-sync-records';
import {
  allScreensTiles,
  defaultSidebarLayout,
  moveSidebarRow,
  removeSidebarSection,
  resolveSidebarLayout,
  SIDEBAR_ROW_HEIGHTS,
  sidebarDropIndex,
  sidebarEditorRows,
  sidebarRowShift,
  toggleSidebarScreen,
} from '../src/utils/sidebar-layout-utils';

const SCREENS = [
  { id: 'a', section: 'one' },
  { id: 'b', section: 'one' },
  { id: 'c', section: 'two' },
  { id: 'd', section: 'two', startsHidden: true },
];
const SECTIONS = [
  { id: 'one', name: 'One' },
  { id: 'two', name: 'Two' },
];
const DEFAULT = defaultSidebarLayout(SCREENS, SECTIONS);
const ids = (layout: SidebarLayout) => layout.sections.map(section => section.items);

describe('sidebar screens (REC-106)', () => {
  it('starts with Social, Needs, Body and Journal on the sidebar', () => {
    const shown = ids(defaultSidebarLayout(SIDEBAR_SCREENS, DEFAULT_SIDEBAR_SECTIONS)).flat();
    for (const id of ['social', 'needs', 'body', 'journal']) expect(shown).toContain(id);
  });
  it('is the way into Body and Journal, which have no cards on Stats (REC-107)', () => {
    expect(getSidebarScreen('body')?.route).toBe('Measurements');
    expect(getSidebarScreen('journal')?.route).toBe('Journal');
  });
  it('has unique ids and a section for every screen', () => {
    expect(new Set(SIDEBAR_SCREENS.map(screen => screen.id)).size).toBe(SIDEBAR_SCREENS.length);
    for (const screen of SIDEBAR_SCREENS) {
      expect(DEFAULT_SIDEBAR_SECTIONS.some(section => section.id === screen.section)).toBe(true);
      expect(getSidebarScreen(screen.id)).toBe(screen);
    }
  });
  it('keeps names short enough for the phone rail', () => {
    for (const { label, railLabel } of SIDEBAR_SCREENS) expect((railLabel ?? label).length).toBeLessThanOrEqual(9);
  });
  it('knows which routes are sidebar screens', () => {
    expect(isSidebarRoute('Social')).toBe(true);
    expect(isSidebarRoute('BehaviorLog')).toBe(false);
    expect(isSidebarRoute(undefined)).toBe(false);
  });
  it('gives Cues and Reminders their own screens (REC-113)', () => {
    expect(getActiveSidebarId('Cues')).toBe('cues');
    expect(getActiveSidebarId('Reminders')).toBe('reminders-screen');
  });
  it('puts Reminders under Cues on a saved sidebar that had it hidden (REC-113)', () => {
    const saved: SidebarLayout = {
      sections: [{ id: 'habit', name: 'Habit loop', items: ['cues', 'cravings'] }],
      hidden: ['reminders'],
    };
    const layout = resolveSidebarLayout(saved, SIDEBAR_SCREENS, DEFAULT_SIDEBAR_SECTIONS);
    expect(layout.sections[0].items.slice(0, 2)).toEqual(['cues', 'reminders-screen']);
    expect(layout.hidden).not.toContain('reminders-screen');
  });
  it('keeps Reminders where the user had put it (REC-113)', () => {
    const saved: SidebarLayout = {
      sections: [{ id: 'habit', name: 'Habit loop', items: ['cues', 'cravings', 'reminders'] }],
      hidden: [],
    };
    const layout = resolveSidebarLayout(saved, SIDEBAR_SCREENS, DEFAULT_SIDEBAR_SECTIONS);
    const items = layout.sections[0].items;
    expect(items.indexOf('reminders-screen')).toBeGreaterThan(items.indexOf('cravings'));
    expect(items).not.toContain('reminders');
  });
  it('syncs the layout between phone and web', () => {
    expect(SYNCED_KEYS).toContain('recupero-sidebar');
  });
  it('keeps what ☰ opens to each device', () => {
    expect(DEVICE_ONLY_FIELDS['recupero-sidebar']).toContain('phoneView');
  });
});

describe('resolveSidebarLayout', () => {
  it('uses the starting layout when nothing is saved', () => {
    expect(resolveSidebarLayout({ sections: [], hidden: [] }, SCREENS, SECTIONS)).toEqual(DEFAULT);
    expect(ids(DEFAULT)).toEqual([['a', 'b'], ['c']]);
    expect(DEFAULT.hidden).toEqual(['d']);
  });
  it('drops unknown screens and doubles', () => {
    const saved = {
      sections: [{ id: 'x', name: 'Mine', items: ['gone', 'c', 'a', 'c'] }],
      hidden: ['a', 'b', 'd', 'old'],
    };
    const layout = resolveSidebarLayout(saved, SCREENS, SECTIONS);
    expect(ids(layout)).toEqual([['c', 'a']]);
    expect(layout.hidden).toEqual(['b', 'd']);
  });
  it('gives a screen added by an update its starting place, or Hidden', () => {
    const saved = {
      sections: [
        { id: 'two', name: 'Two', items: ['c'] },
        { id: 'one', name: 'One', items: ['b'] },
      ],
      hidden: [],
    };
    const layout = resolveSidebarLayout(saved, SCREENS, SECTIONS);
    expect(ids(layout)).toEqual([['c'], ['a', 'b']]);
    expect(layout.hidden).toEqual(['d']);
  });
  it('puts a new screen in the last section when its own was removed', () => {
    const saved = { sections: [{ id: 'x', name: 'Mine', items: ['b', 'c'] }], hidden: ['d'] };
    expect(ids(resolveSidebarLayout(saved, SCREENS, SECTIONS))).toEqual([['a', 'b', 'c']]);
  });
});

describe('editing the sidebar', () => {
  it('hides a screen and puts it back where it started', () => {
    const hidden = toggleSidebarScreen(DEFAULT, SCREENS, 'a');
    expect(ids(hidden)).toEqual([['b'], ['c']]);
    expect(hidden.hidden).toEqual(['a', 'd']);
    expect(toggleSidebarScreen(hidden, SCREENS, 'a')).toEqual(DEFAULT);
  });
  it('joins a removed section to the one above, and keeps the first', () => {
    expect(ids(removeSidebarSection(DEFAULT, 'two'))).toEqual([['a', 'b', 'c']]);
    expect(removeSidebarSection(DEFAULT, 'one')).toBe(DEFAULT);
  });
  it('moves a screen between sections and into Hidden', () => {
    const rows = sidebarEditorRows(DEFAULT);
    expect(rows.map(row => row.key)).toEqual(['section:one', 'a', 'b', 'section:two', 'c', 'add', 'hidden', 'd']);
    expect(ids(moveSidebarRow(rows, 1, 3))).toEqual([['b'], ['a', 'c']]);
    expect(ids(moveSidebarRow(rows, 4, 0))).toEqual([['c', 'a', 'b'], []]);
    expect(moveSidebarRow(rows, 1, 6)).toEqual({
      ...DEFAULT,
      sections: [{ ...DEFAULT.sections[0], items: ['b'] }, DEFAULT.sections[1]],
      hidden: ['a', 'd'],
    });
    expect(ids(moveSidebarRow(rows, 7, 2))).toEqual([['a', 'd', 'b'], ['c']]);
  });
  it('drops past a neighbour once over half of it, never above the first section name', () => {
    const rows = sidebarEditorRows(DEFAULT);
    const { screen } = SIDEBAR_ROW_HEIGHTS;
    expect(sidebarDropIndex(rows, 1, screen / 2 - 1)).toBe(1);
    expect(sidebarDropIndex(rows, 1, screen / 2 + 1)).toBe(2);
    expect(sidebarDropIndex(rows, 2, -500)).toBe(1);
    expect(sidebarDropIndex(rows, 1, 5000)).toBe(rows.length - 1);
  });
  it('moves the rows between aside while dragging', () => {
    expect([0, 1, 2, 3, 4].map(index => sidebarRowShift(index, 1, 3, 46))).toEqual([0, 0, -46, -46, 0]);
    expect([0, 1, 2, 3].map(index => sidebarRowShift(index, 3, 1, 46))).toEqual([0, 46, 46, 0]);
  });
});

describe('allScreensTiles', () => {
  const layout: SidebarLayout = {
    sections: [
      { id: 'one', name: 'One', items: ['stats', 'settings'] },
      { id: 'app', name: 'App', items: ['settings'] },
    ],
    hidden: ['away', 'settings'],
  };
  it('leaves Settings to the header button, with no empty section behind', () => {
    const tiles = allScreensTiles(layout);
    expect(tiles.sections).toEqual([{ id: 'one', name: 'One', items: ['stats'] }]);
    expect(tiles.hidden).toEqual(['away']);
  });
  it('leaves the saved layout alone, so the icon rail keeps Settings', () => {
    allScreensTiles(layout);
    expect(layout.sections[1].items).toEqual(['settings']);
  });
});
