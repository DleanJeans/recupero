import type { Dashboard, DashboardWidget, DashboardWidgetType, WidgetSize } from '../types/dashboard';

export const DASHBOARD_NAME_MAX = 18;
export const DASHBOARD_ROW_HEIGHT = 124;
export const DASHBOARD_GAP = 10;
/** Grid width from which the dashboard has four columns instead of two. */
const FOUR_COLUMN_MIN = 660;

export const WIDGET_SIZE_LABELS: Record<WidgetSize, string> = { small: 'Small', wide: 'Wide', large: 'Large' };
export const WIDGET_CELLS: Record<WidgetSize, { w: number; h: number }> = {
  small: { w: 1, h: 1 },
  wide: { w: 2, h: 1 },
  large: { w: 2, h: 2 },
};

/** Name and sizes of each widget, in the order the "Add a widget" list shows them. The first size is the default. */
export const WIDGET_INFO: Record<DashboardWidgetType, { name: string; sizes: readonly WidgetSize[] }> = {
  needs: { name: 'Needs', sizes: ['wide', 'small', 'large'] },
  behavior: { name: 'Log a behavior', sizes: ['small', 'wide'] },
  goal: { name: 'Daily goal', sizes: ['small', 'wide'] },
  supplies: { name: 'Supplies', sizes: ['wide', 'small', 'large'] },
  sunlight: { name: 'Sunlight', sizes: ['small', 'wide'] },
  weight: { name: 'Weight', sizes: ['small', 'wide', 'large'] },
  health: { name: 'Mind and Body', sizes: ['wide', 'small'] },
  checklist: { name: 'Checklist', sizes: ['wide', 'small'] },
  urge: { name: 'Craving', sizes: ['small'] },
  money: { name: 'Balance', sizes: ['small'] },
  tasks: { name: 'Tasks', sizes: ['large', 'wide'] },
  journal: { name: 'Journal', sizes: ['wide', 'large'] },
};
export const WIDGET_TYPES = Object.keys(WIDGET_INFO) as DashboardWidgetType[];
const SIZE_ORDER: readonly WidgetSize[] = ['small', 'wide', 'large'];

/** A widget's sizes from small to large, for the size switch. */
export function getWidgetSizes(type: DashboardWidgetType): WidgetSize[] {
  return SIZE_ORDER.filter(size => WIDGET_INFO[type].sizes.includes(size));
}

/** Shown until the first change to a dashboard, which saves it. Never saved by itself, so a new device can't
 *  overwrite synced dashboards with it. */
export const DEFAULT_DASHBOARDS: readonly Dashboard[] = [
  {
    id: 'today',
    name: 'Today',
    widgets: [
      { id: 'today-needs', type: 'needs', size: 'wide' },
      { id: 'today-behavior', type: 'behavior', size: 'small' },
      { id: 'today-goal', type: 'goal', size: 'small' },
      { id: 'today-tasks', type: 'tasks', size: 'large' },
      { id: 'today-supplies', type: 'supplies', size: 'wide' },
      { id: 'today-sunlight', type: 'sunlight', size: 'small' },
      { id: 'today-weight', type: 'weight', size: 'small' },
      { id: 'today-health', type: 'health', size: 'wide' },
      { id: 'today-journal', type: 'journal', size: 'wide' },
    ],
  },
];

export function getDashboards(saved: readonly Dashboard[]): readonly Dashboard[] {
  return saved.length > 0 ? saved : DEFAULT_DASHBOARDS;
}

export function getDashboardColumns(width: number): 2 | 4 {
  return width >= FOUR_COLUMN_MIN ? 4 : 2;
}

export interface PackedWidget {
  id: string;
  /** Cell position and size. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Puts each widget, in order, in the first free spot from the top left, so small ones fill the gaps. */
export function packWidgets(
  widgets: readonly Pick<DashboardWidget, 'id' | 'size'>[],
  columns: number,
): { cells: PackedWidget[]; rows: number } {
  const taken = new Set<string>();
  const cells: PackedWidget[] = [];
  let rows = 0;
  for (const widget of widgets) {
    const { h } = WIDGET_CELLS[widget.size];
    const w = Math.min(columns, WIDGET_CELLS[widget.size].w);
    const isFree = (x: number, y: number) => {
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) if (taken.has(`${x + dx}:${y + dy}`)) return false;
      return true;
    };
    let x = 0;
    let y = 0;
    while (!isFree(x, y)) {
      x++;
      if (x + w > columns) {
        x = 0;
        y++;
      }
    }
    for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) taken.add(`${x + dx}:${y + dy}`);
    cells.push({ id: widget.id, x, y, w, h });
    rows = Math.max(rows, y + h);
  }
  return { cells, rows };
}

export interface PixelRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function getCellRect(cell: Omit<PackedWidget, 'id'>, columnWidth: number): PixelRect {
  return {
    left: cell.x * (columnWidth + DASHBOARD_GAP),
    top: cell.y * (DASHBOARD_ROW_HEIGHT + DASHBOARD_GAP),
    width: cell.w * columnWidth + (cell.w - 1) * DASHBOARD_GAP,
    height: cell.h * DASHBOARD_ROW_HEIGHT + (cell.h - 1) * DASHBOARD_GAP,
  };
}

/** Height of a grid of `rows` rows. */
export function getGridHeight(rows: number): number {
  return rows > 0 ? rows * DASHBOARD_ROW_HEIGHT + (rows - 1) * DASHBOARD_GAP : 0;
}

/** The widget under a point of the grid, leaving out the one being dragged. */
export function findWidgetAt(
  cells: readonly PackedWidget[],
  point: { x: number; y: number },
  columnWidth: number,
  excludeId: string,
): string | undefined {
  return cells.find(cell => {
    if (cell.id === excludeId) return false;
    const rect = getCellRect(cell, columnWidth);
    return (
      point.x >= rect.left &&
      point.x <= rect.left + rect.width &&
      point.y >= rect.top &&
      point.y <= rect.top + rect.height
    );
  })?.id;
}

/** Moves one widget to where another one is. */
export function moveWidgetTo(
  widgets: readonly DashboardWidget[],
  widgetId: string,
  targetId: string,
): DashboardWidget[] {
  const from = widgets.findIndex(widget => widget.id === widgetId);
  const to = widgets.findIndex(widget => widget.id === targetId);
  const next = [...widgets];
  if (from < 0 || to < 0 || from === to) return next;
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Puts a removed widget back where it was. */
export function insertWidget(
  widgets: readonly DashboardWidget[],
  widget: DashboardWidget,
  index: number,
): DashboardWidget[] {
  if (widgets.some(({ id }) => id === widget.id)) return [...widgets];
  return [...widgets.slice(0, index), widget, ...widgets.slice(index)];
}
