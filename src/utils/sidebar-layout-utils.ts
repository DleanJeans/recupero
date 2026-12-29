import type { SidebarLayout, SidebarSection } from '../types/sidebar';

/** What the layout needs to know about a screen (see SIDEBAR_SCREENS). */
export interface SidebarScreenInfo {
  id: string;
  section: string;
  startsHidden?: boolean;
  replaces?: string;
}

export type SidebarSectionInfo = Omit<SidebarSection, 'items'>;

/** The layout of a sidebar nobody has changed yet. */
export function defaultSidebarLayout(
  screens: readonly SidebarScreenInfo[],
  sections: readonly SidebarSectionInfo[],
): SidebarLayout {
  return {
    sections: sections.map(section => ({
      ...section,
      items: screens.filter(screen => screen.section === section.id && !screen.startsHidden).map(screen => screen.id),
    })),
    hidden: screens.filter(screen => screen.startsHidden).map(screen => screen.id),
  };
}

/** Adds a screen to its starting section (else the last one), before the first screen that starts after it. */
function placeScreen(layout: SidebarLayout, screens: readonly SidebarScreenInfo[], id: string): SidebarLayout {
  const order = new Map(screens.map((screen, index) => [screen.id, index]));
  const home = screens.find(screen => screen.id === id)?.section;
  const found = layout.sections.findIndex(section => section.id === home);
  const target = found >= 0 ? found : layout.sections.length - 1;
  return {
    hidden: layout.hidden.filter(item => item !== id),
    sections: layout.sections.map((section, index) => {
      if (index !== target) return section;
      const before = section.items.findIndex(item => (order.get(item) ?? 0) > (order.get(id) ?? 0));
      const at = before >= 0 ? before : section.items.length;
      return { ...section, items: [...section.items.slice(0, at), id, ...section.items.slice(at)] };
    }),
  };
}

/**
 * The saved layout matched to the screens this version has: ones it doesn't know are left out, doubles are dropped,
 * and screens the layout has never seen (added by an update) take their starting place.
 */
export function resolveSidebarLayout(
  saved: SidebarLayout,
  screens: readonly SidebarScreenInfo[],
  sections: readonly SidebarSectionInfo[],
): SidebarLayout {
  if (!Array.isArray(saved?.sections) || saved.sections.length === 0) return defaultSidebarLayout(screens, sections);
  const known = new Set(screens.map(screen => screen.id));
  const seen = new Set<string>();
  const successors = new Map(screens.flatMap(screen => (screen.replaces ? [[screen.replaces, screen.id]] : [])));
  const keep = (items: readonly string[] | undefined) =>
    (items ?? []).filter(id => {
      if (!known.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  let layout: SidebarLayout = {
    sections: saved.sections.map(section => ({
      ...section,
      items: keep(section.items?.map(id => successors.get(id) ?? id)),
    })),
    hidden: [],
  };
  layout.hidden = keep(saved.hidden);
  for (const screen of screens) {
    if (seen.has(screen.id)) continue;
    layout = screen.startsHidden
      ? { ...layout, hidden: [...layout.hidden, screen.id] }
      : placeScreen(layout, screens, screen.id);
  }
  return layout;
}

/** Hides a shown screen, or puts a hidden one back in its starting section. */
export function toggleSidebarScreen(
  layout: SidebarLayout,
  screens: readonly SidebarScreenInfo[],
  id: string,
): SidebarLayout {
  if (layout.hidden.includes(id)) return placeScreen(layout, screens, id);
  return {
    sections: layout.sections.map(section => ({ ...section, items: section.items.filter(item => item !== id) })),
    hidden: [id, ...layout.hidden],
  };
}

/** Removes a section; its screens join the one above. The first section always stays. */
export function removeSidebarSection(layout: SidebarLayout, sectionId: string): SidebarLayout {
  const index = layout.sections.findIndex(section => section.id === sectionId);
  if (index <= 0) return layout;
  const { items } = layout.sections[index];
  return {
    ...layout,
    sections: layout.sections
      .map((section, i) => (i === index - 1 ? { ...section, items: [...section.items, ...items] } : section))
      .filter(section => section.id !== sectionId),
  };
}

/** The All screens tiles: Settings is a button in its header instead, and a section left empty is dropped. */
export function allScreensTiles(layout: SidebarLayout): SidebarLayout {
  const tiles = (ids: string[]) => ids.filter(id => id !== 'settings');
  return {
    sections: layout.sections
      .map(section => ({ ...section, items: tiles(section.items) }))
      .filter(section => section.items.length > 0),
    hidden: tiles(layout.hidden),
  };
}

/** One line of the Customize list. */
export type SidebarEditorRow =
  | { kind: 'section'; key: string; id: string; name: string }
  | { kind: 'screen'; key: string; id: string; hidden: boolean }
  | { kind: 'add'; key: string }
  | { kind: 'hidden'; key: string };

/** Heights of the Customize rows, gaps included: dragging works out the drop place from them. */
export const SIDEBAR_ROW_HEIGHTS: Record<SidebarEditorRow['kind'], number> = {
  section: 44,
  screen: 46,
  add: 58,
  hidden: 40,
};

export function sidebarEditorRows(layout: SidebarLayout): SidebarEditorRow[] {
  return [
    ...layout.sections.flatMap((section): SidebarEditorRow[] => [
      { kind: 'section', key: `section:${section.id}`, id: section.id, name: section.name },
      ...section.items.map((id): SidebarEditorRow => ({ kind: 'screen', key: id, id, hidden: false })),
    ]),
    { kind: 'add', key: 'add' },
    { kind: 'hidden', key: 'hidden' },
    ...layout.hidden.map((id): SidebarEditorRow => ({ kind: 'screen', key: id, id, hidden: true })),
  ];
}

/** Row index a dragged row lands on after moving `dy`: it passes a neighbour once it is over half of it. */
export function sidebarDropIndex(rows: readonly SidebarEditorRow[], from: number, dy: number): number {
  const step = dy < 0 ? -1 : 1;
  let left = Math.abs(dy);
  let index = from;
  while (true) {
    const next = index + step;
    // Nothing goes above the first section's name
    if (next < 1 || next >= rows.length) return index;
    const height = SIDEBAR_ROW_HEIGHTS[rows[next].kind];
    if (left < height / 2) return index;
    left -= height;
    index = next;
  }
}

/** How far another row moves aside while the row at `from` is held over `to`. */
export function sidebarRowShift(index: number, from: number, to: number, draggedHeight: number): number {
  if (index > from && index <= to) return -draggedHeight;
  if (index < from && index >= to) return draggedHeight;
  return 0;
}

/** The layout after moving a row, read back from the list. */
export function moveSidebarRow(rows: readonly SidebarEditorRow[], from: number, to: number): SidebarLayout {
  const next = [...rows];
  const [moved] = next.splice(from, 1);
  next.splice(Math.max(1, to), 0, moved);
  const layout: SidebarLayout = { sections: [], hidden: [] };
  let inHidden = false;
  for (const row of next) {
    if (row.kind === 'hidden') inHidden = true;
    else if (row.kind === 'section') layout.sections.push({ id: row.id, name: row.name, items: [] });
    else if (row.kind === 'screen') {
      if (inHidden) layout.hidden.push(row.id);
      else layout.sections[layout.sections.length - 1]?.items.push(row.id);
    }
  }
  return layout;
}
