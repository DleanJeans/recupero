/**
 * Logs that clean-ups must leave alone because something else points at them by id (an amount set by hand for a need).
 * The needs store reads the behavior store, so it registers its ids here instead of being imported there.
 */
let read: () => ReadonlySet<string> = () => new Set();

export function registerProtectedLogIds(reader: () => ReadonlySet<string>): void {
  read = reader;
}

export const getProtectedLogIds = (): ReadonlySet<string> => read();
