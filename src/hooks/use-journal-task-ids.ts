import { useMemo } from 'react';
import { useJournalStore } from '../store/journal-store';
import { useSettingsStore } from '../store/settings-store';
import { getJournalTaskIds } from '../utils/journal-utils';

const NONE: ReadonlySet<string> = new Set();

/** Tasks linked in the journal, for the hint on their cards. None while the journal is hidden. */
export function useJournalTaskIds(): ReadonlySet<string> {
  const pages = useJournalStore(state => state.pages);
  const hidden = useSettingsStore(state => state.hidePrivate);
  return useMemo(() => (hidden ? NONE : getJournalTaskIds(pages)), [pages, hidden]);
}
