import { create } from 'zustand';

/** Whether the browser extension answered in this tab (web only). Not saved: it says hello on every load. */
interface BrowserExtensionStore {
  /** Extension version, or null when no extension has answered */
  version: string | null;
  /** When visits from the extension were last turned into logs */
  lastSyncAt: number | null;
  setSynced: (version: string | null, at: number) => void;
}

export const useBrowserExtensionStore = create<BrowserExtensionStore>(set => ({
  version: null,
  lastSyncAt: null,
  setSynced: (version, at) => set({ version, lastSyncAt: at }),
}));
