/**
 * Web only: stops the browser from highlighting text while a drag (e.g. resizing the sidebar) is in progress.
 * Returns a function that restores selection; it also restores itself if the mouse is released outside the
 * window or the window loses focus. Does nothing on native.
 */
export function lockWebTextSelection(): () => void {
  const doc = (globalThis as { document?: Document }).document;
  const win = (globalThis as { window?: Window }).window;
  if (!doc?.body || !win) return () => {};
  const style = doc.body.style;
  const previous = style.userSelect;
  const previousWebkit = (style as unknown as { webkitUserSelect?: string }).webkitUserSelect ?? '';
  style.userSelect = 'none';
  (style as unknown as { webkitUserSelect: string }).webkitUserSelect = 'none';
  doc.getSelection?.()?.removeAllRanges();
  const preventSelect = (e: Event) => e.preventDefault();
  doc.addEventListener('selectstart', preventSelect);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    style.userSelect = previous;
    (style as unknown as { webkitUserSelect: string }).webkitUserSelect = previousWebkit;
    doc.removeEventListener('selectstart', preventSelect);
    win.removeEventListener('mouseup', release);
    win.removeEventListener('pointerup', release);
    win.removeEventListener('blur', release);
  };
  win.addEventListener('mouseup', release);
  win.addEventListener('pointerup', release);
  win.addEventListener('blur', release);
  return release;
}
