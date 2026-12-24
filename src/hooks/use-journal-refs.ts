import { useMemo, useRef } from 'react';
import { useSettingsStore } from '../store/settings-store';
import type { JournalRefs } from '../types/journal';
import { buildJournalRefs } from '../utils/journal-ref-utils';
import { useLinkTargets } from './use-link-targets';

/** The items linked in a page as they are now. Keeps the same object until one of them changes. */
export function useJournalRefs(text: string, today: string): JournalRefs {
  const targets = useLinkTargets();
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const last = useRef<{ key: string; refs: JournalRefs }>({ key: '{}', refs: {} });
  return useMemo(() => {
    const refs = buildJournalRefs(text, targets, { today, hidePrivate });
    const key = JSON.stringify(refs);
    if (key !== last.current.key) last.current = { key, refs };
    return last.current.refs;
  }, [text, targets, today, hidePrivate]);
}
