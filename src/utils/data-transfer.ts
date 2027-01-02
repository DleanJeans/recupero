import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { sendFileToDev } from '../../modules/dev-handoff';
import { useBehaviorStore } from '../store/behavior-store';
import { CHECKLISTS_STORAGE_KEY, useChecklistsStore } from '../store/checklists-store';
import { useCuesStore } from '../store/cues-store';
import { DASHBOARDS_STORAGE_KEY, useDashboardsStore } from '../store/dashboards-store';
import { GUIDED_ROUTINES_STORAGE_KEY, useGuidedRoutinesStore } from '../store/guided-routines-store';
import { IDENTITIES_STORAGE_KEY, useIdentitiesStore } from '../store/identities-store';
import { INVENTORY_STORAGE_KEY, useInventoryStore } from '../store/inventory-store';
import { journalStorage, useJournalStore } from '../store/journal-store';
import { PARTS_STORAGE_KEY, usePartsStore } from '../store/parts-store';
import { usePeopleStore } from '../store/people-store';
import { PROJECTS_STORAGE_KEY, useProjectsStore } from '../store/projects-store';
import { useSettingsStore } from '../store/settings-store';
import { useShopStore } from '../store/shop-store';
import { JOURNAL_STORAGE_KEY } from './journal-storage';
import { buildJournalMarkdown } from './journal-utils';
import { resolveLinkTarget } from './metadata-link-utils';

const STORAGE_KEYS = {
  behaviors: 'recupero-behaviors',
  settings: 'recupero-settings',
  shop: 'recupero-shop',
  cues: 'recupero-cues',
  checklists: CHECKLISTS_STORAGE_KEY,
  guidedRoutines: GUIDED_ROUTINES_STORAGE_KEY,
  people: 'recupero-people',
  projects: PROJECTS_STORAGE_KEY,
  identities: IDENTITIES_STORAGE_KEY,
  parts: PARTS_STORAGE_KEY,
  inventory: INVENTORY_STORAGE_KEY,
  dashboards: DASHBOARDS_STORAGE_KEY,
} as const;

interface ExportData {
  version: 1 | 2;
  exportedAt: string;
  behaviors: string | null;
  settings: string | null;
  shop?: string | null;
  cues?: string | null;
  checklists?: string | null;
  /** Guided routines such as Quick nap. Absent in older backups. */
  guidedRoutines?: string | null;
  /** People from the Social need; person metadata on logs points at them. Absent in older backups. */
  people?: string | null;
  /** Skill-tree projects. Absent in older backups. */
  projects?: string | null;
  /** "I'm someone who …" bars. Absent in older backups. */
  identities?: string | null;
  parts?: string | null;
  /** Inventory items and dashboards. Absent in older backups. */
  inventory?: string | null;
  dashboards?: string | null;
  /** Journal pages, all in one text (on the device they are stored by month). Absent in older backups. */
  journal?: string | null;
}

function isPersistedStore(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const parsed: unknown = JSON.parse(value);
    return typeof parsed === 'object' && parsed !== null && 'state' in parsed && typeof parsed.state === 'object';
  } catch {
    return false;
  }
}

function writeCacheFile(name: string, text: string): File {
  const file = new File(Paths.cache, name);
  file.write(text);
  return file;
}

/** Hands a file to the person: the share sheet on the phone, a normal download in the browser. */
async function shareTextFile(name: string, text: string, mimeType: string, dialogTitle: string): Promise<void> {
  if (Platform.OS !== 'web') {
    await Sharing.shareAsync(writeCacheFile(name, text).uri, { mimeType, dialogTitle });
    return;
  }
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers start reading the file only after the click has finished
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function buildBackup(): Promise<{ name: string; json: string; summary: string }> {
  const [
    behaviors,
    settings,
    shop,
    cues,
    checklists,
    people,
    projects,
    identities,
    parts,
    inventory,
    dashboards,
    guidedRoutines,
  ] = await Promise.all([
    AsyncStorage.getItem(STORAGE_KEYS.behaviors),
    AsyncStorage.getItem(STORAGE_KEYS.settings),
    AsyncStorage.getItem(STORAGE_KEYS.shop),
    AsyncStorage.getItem(STORAGE_KEYS.cues),
    AsyncStorage.getItem(STORAGE_KEYS.checklists),
    AsyncStorage.getItem(STORAGE_KEYS.people),
    AsyncStorage.getItem(STORAGE_KEYS.projects),
    AsyncStorage.getItem(STORAGE_KEYS.identities),
    AsyncStorage.getItem(STORAGE_KEYS.parts),
    AsyncStorage.getItem(STORAGE_KEYS.inventory),
    AsyncStorage.getItem(STORAGE_KEYS.dashboards),
    AsyncStorage.getItem(STORAGE_KEYS.guidedRoutines),
  ]);

  const journal = await journalStorage.getItem(JOURNAL_STORAGE_KEY);

  const data: ExportData = {
    version: 2,
    exportedAt: new Date().toISOString(),
    behaviors,
    settings,
    shop,
    cues,
    checklists,
    people,
    projects,
    identities,
    parts,
    inventory,
    dashboards,
    guidedRoutines,
    journal: journal ? JSON.stringify(journal) : null,
  };

  const json = JSON.stringify(data, null, 2);
  const name = `recupero-backup-${new Date().toISOString().slice(0, 10)}.json`;

  const behaviorState = behaviors ? JSON.parse(behaviors).state : null;
  const behaviorCount = behaviorState?.behaviors?.length ?? 0;
  const taskCount = behaviorState?.tasks?.length ?? 0;
  return { name, json, summary: `${behaviorCount} behaviors and ${taskCount} tasks` };
}

export async function exportToFile(): Promise<{ success: boolean; message: string }> {
  try {
    const { name, json, summary } = await buildBackup();
    await shareTextFile(name, json, 'application/json', 'Export Recupero Data');
    return { success: true, message: `Exported ${summary}` };
  } catch (error) {
    return { success: false, message: `Export failed: ${error instanceof Error ? error.message : 'Unknown error'}` };
  }
}

/** Exports a backup and opens it straight in the Recupero dev build, which offers to import it. */
export async function sendToDevBuild(): Promise<{ success: boolean; message: string }> {
  try {
    const { name, json, summary } = await buildBackup();
    const opened = await sendFileToDev(writeCacheFile(name, json).uri);
    if (!opened) {
      return { success: false, message: 'Recupero Dev is not installed, or it was built before Send to dev existed' };
    }
    return { success: true, message: `Sent ${summary}` };
  } catch (error) {
    return { success: false, message: `Send failed: ${error instanceof Error ? error.message : 'Unknown error'}` };
  }
}

/** Shares every journal page as one Markdown file, newest day first. */
export async function exportJournal(): Promise<{ success: boolean; message: string }> {
  try {
    const { pages } = useJournalStore.getState();
    const { tasks, behaviors } = useBehaviorStore.getState();
    const targets = { tasks, behaviors, people: usePeopleStore.getState().people };
    const markdown = buildJournalMarkdown(pages, (type, id) => resolveLinkTarget(type, id, targets)?.label);
    const name = `recupero-journal-${new Date().toISOString().slice(0, 10)}.md`;
    await shareTextFile(name, markdown, 'text/markdown', 'Export journal');
    return { success: true, message: `Exported ${pages.length} pages` };
  } catch (error) {
    return { success: false, message: `Export failed: ${error instanceof Error ? error.message : 'Unknown error'}` };
  }
}

/** Text of a picked backup. On the web the picker gives a browser link, which expo-file-system can't open. */
async function readPickedFile(fileUri: string): Promise<string> {
  if (Platform.OS === 'web') return (await fetch(fileUri)).text();
  return new File(fileUri).text();
}

export async function importFromFile(fileUri: string): Promise<{ success: boolean; message: string }> {
  try {
    const json = await readPickedFile(fileUri);

    const data = JSON.parse(json) as Partial<ExportData>;

    if ((data.version !== 1 && data.version !== 2) || !isPersistedStore(data.behaviors)) {
      return { success: false, message: 'Invalid format — export from Recupero first' };
    }

    const entries = [
      [STORAGE_KEYS.behaviors, data.behaviors],
      ...(data.settings == null ? [] : [[STORAGE_KEYS.settings, data.settings]]),
      ...(data.shop == null ? [] : [[STORAGE_KEYS.shop, data.shop]]),
      ...(data.cues == null ? [] : [[STORAGE_KEYS.cues, data.cues]]),
      ...(data.checklists == null ? [] : [[STORAGE_KEYS.checklists, data.checklists]]),
      ...(data.people == null ? [] : [[STORAGE_KEYS.people, data.people]]),
      ...(data.projects == null ? [] : [[STORAGE_KEYS.projects, data.projects]]),
      ...(data.identities == null ? [] : [[STORAGE_KEYS.identities, data.identities]]),
      ...(data.parts == null ? [] : [[STORAGE_KEYS.parts, data.parts]]),
      ...(data.inventory == null ? [] : [[STORAGE_KEYS.inventory, data.inventory]]),
      ...(data.dashboards == null ? [] : [[STORAGE_KEYS.dashboards, data.dashboards]]),
      ...(data.guidedRoutines == null ? [] : [[STORAGE_KEYS.guidedRoutines, data.guidedRoutines]]),
    ] as Array<[string, string]>;
    const journal = data.journal ?? null;
    if (entries.some(([, value]) => !isPersistedStore(value)) || (journal !== null && !isPersistedStore(journal))) {
      return { success: false, message: 'Invalid format — export from Recupero first' };
    }

    const previousEntries = await AsyncStorage.multiGet(entries.map(([key]) => key));
    const previousJournal = await journalStorage.getItem(JOURNAL_STORAGE_KEY);
    try {
      await AsyncStorage.multiSet(entries);
      if (journal !== null) await journalStorage.setItem(JOURNAL_STORAGE_KEY, JSON.parse(journal));
      await Promise.all([
        useBehaviorStore.persist.rehydrate(),
        useSettingsStore.persist.rehydrate(),
        useShopStore.persist.rehydrate(),
        useCuesStore.persist.rehydrate(),
        useChecklistsStore.persist.rehydrate(),
        usePeopleStore.persist.rehydrate(),
        useProjectsStore.persist.rehydrate(),
        useIdentitiesStore.persist.rehydrate(),
        usePartsStore.persist.rehydrate(),
        useInventoryStore.persist.rehydrate(),
        useDashboardsStore.persist.rehydrate(),
        useGuidedRoutinesStore.persist.rehydrate(),
        useJournalStore.persist.rehydrate(),
      ]);
    } catch (error) {
      try {
        const previousValues = previousEntries.filter(([, value]) => value != null) as Array<[string, string]>;
        const missingKeys = previousEntries.filter(([, value]) => value == null).map(([key]) => key);
        if (previousValues.length > 0) await AsyncStorage.multiSet(previousValues);
        if (missingKeys.length > 0) await AsyncStorage.multiRemove(missingKeys);
        if (journal !== null) {
          if (previousJournal) await journalStorage.setItem(JOURNAL_STORAGE_KEY, previousJournal);
          else await journalStorage.removeItem(JOURNAL_STORAGE_KEY);
        }
        await Promise.all([
          useBehaviorStore.persist.rehydrate(),
          useSettingsStore.persist.rehydrate(),
          useShopStore.persist.rehydrate(),
          useCuesStore.persist.rehydrate(),
          useChecklistsStore.persist.rehydrate(),
          usePeopleStore.persist.rehydrate(),
          useProjectsStore.persist.rehydrate(),
          useIdentitiesStore.persist.rehydrate(),
          usePartsStore.persist.rehydrate(),
          useInventoryStore.persist.rehydrate(),
          useDashboardsStore.persist.rehydrate(),
          useGuidedRoutinesStore.persist.rehydrate(),
          useJournalStore.persist.rehydrate(),
        ]);
      } catch {
        // Preserve the original import error; the caller still receives failure.
      }
      throw error;
    }

    const behaviorState = data.behaviors ? JSON.parse(data.behaviors).state : null;
    const behaviorCount = behaviorState?.behaviors?.length ?? 0;
    const taskCount = behaviorState?.tasks?.length ?? 0;
    return { success: true, message: `Imported ${behaviorCount} behaviors and ${taskCount} tasks` };
  } catch (error) {
    return { success: false, message: `Import failed: ${error instanceof Error ? error.message : 'Unknown error'}` };
  }
}
