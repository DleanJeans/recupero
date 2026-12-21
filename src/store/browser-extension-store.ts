import { create } from 'zustand';
import type { ExtensionSite } from '../utils/browser-extension-utils';

/** Whether the browser extension answered in this tab (web only). Not saved: it says hello on every load. */
interface BrowserExtensionStore {
  /** Extension version, or null when no extension has answered */
  version: string | null;
  /** When visits from the extension were last turned into logs */
  lastSyncAt: number | null;
  /** Sites the extension saw in the last week, for the Edit Behavior site picker. Null: an older extension that sends none. */
  sites: ExtensionSite[] | null;
  setSynced: (version: string | null, at: number, sites?: ExtensionSite[]) => void;
}

export const useBrowserExtensionStore = create<BrowserExtensionStore>(set => ({
  version: null,
  lastSyncAt: null,
  sites: null,
  setSynced: (version, at, sites) => set({ version, lastSyncAt: at, sites: sites ?? null }),
}));
