export type DashboardWidgetType =
  | 'needs'
  | 'tasks'
  | 'behavior'
  | 'goal'
  | 'supplies'
  | 'sunlight'
  | 'weight'
  | 'health'
  | 'journal'
  | 'checklist'
  | 'urge'
  | 'money';

/** small = 1 x 1 cells, wide = 2 x 1, large = 2 x 2 */
export type WidgetSize = 'small' | 'wide' | 'large';

export interface DashboardWidget {
  id: string;
  type: DashboardWidgetType;
  size: WidgetSize;
  /**
   * What it shows: a behavior id (behavior, urge), a checklist id, or "<category id>:<field key>" (goal).
   * Undefined = the widget picks one itself.
   */
  target?: string;
  /** Needs widget: only these needs. Undefined = all of them. */
  needIds?: string[];
}

export interface Dashboard {
  id: string;
  name: string;
  widgets: DashboardWidget[];
}
