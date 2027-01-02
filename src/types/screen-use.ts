/** One device's openings of one sidebar screen on one day. */
export interface ScreenUseDay {
  /** `<day>|<screen id>|<device id>`, so two devices never write the same record. */
  id: string;
  /** Sidebar screen id (sidebar-screens.ts). */
  screenId: string;
  day: string;
  opens: number;
  /** Time in view, in ms. */
  ms: number;
  lastAt: number;
}
