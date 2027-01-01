/**
 * Whether the Routines pills slide down into the gap between the collapsed FABs. A rest timer pill is nearly the full
 * width of the screen, so sliding it there would put it under the buttons: it stays above them instead.
 */
export function shouldDockPills(fabCollapsed: boolean, restShowing: boolean): boolean {
  return fabCollapsed && !restShowing;
}
