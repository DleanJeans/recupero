import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'recupero-browser-id';
let id: string | null = null;

/** This browser's own id (web only). It stays in localStorage, so it's never synced or part of a backup. */
export function getBrowserId(): string {
  if (id) return id;
  try {
    id = globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
    if (!id) {
      id = uuidv4();
      globalThis.localStorage?.setItem(STORAGE_KEY, id);
    }
  } catch {
    // Storage blocked: the id lasts until the page reloads
    id ??= uuidv4();
  }
  return id;
}
