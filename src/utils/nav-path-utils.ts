function normalizePath(path: string): string {
  const trimmed = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return trimmed || '/';
}

/** True when a saved stack belongs to the page the browser is showing (a different URL means a fresh start). */
export function isSameNavPath(savedPath: string, currentPath: string): boolean {
  return normalizePath(savedPath) === normalizePath(currentPath);
}
