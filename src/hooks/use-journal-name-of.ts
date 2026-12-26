import { useMemo } from 'react';
import type { JournalNameOf } from '../utils/journal-text-utils';
import { resolveLinkTarget } from '../utils/metadata-link-utils';
import { useLinkTargets } from './use-link-targets';

/** Current names of the items the journal links to. */
export function useJournalNameOf(): JournalNameOf {
  const targets = useLinkTargets();
  return useMemo(() => (type, id) => resolveLinkTarget(type, id, targets)?.label, [targets]);
}
