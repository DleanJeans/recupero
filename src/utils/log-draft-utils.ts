import type { CueRef } from '../types/cue';
import { formSnapshot } from './discard-guard-utils';
import type { StackedLog } from './metadata-calculation-utils';

/** What the log form holds before it is saved, as typed. */
export interface LogDraft {
  date: string;
  startSeconds: number;
  endSeconds: number;
  notes: string;
  metadataValues: Record<string, string>;
  typedFormulaKeys: readonly string[];
  cues: readonly CueRef[];
  subId?: string;
  stackedLogs: readonly StackedLog[];
  queueLeftOutIds: readonly string[];
}

/** An emptied box is the same as one never filled, and the order of fields says nothing. */
function filledValues(values: Record<string, string>): [string, string][] {
  return Object.entries(values)
    .filter(([, value]) => value.trim() !== '')
    .sort(([a], [b]) => a.localeCompare(b));
}

function comparable(draft: LogDraft, maxSeconds: number): string {
  return formSnapshot({
    ...draft,
    startSeconds: Math.min(draft.startSeconds, maxSeconds),
    endSeconds: Math.min(draft.endSeconds, maxSeconds),
    notes: draft.notes.trim(),
    metadataValues: filledValues(draft.metadataValues),
    typedFormulaKeys: [...draft.typedFormulaKeys].sort(),
    cues: [...draft.cues].sort(),
    stackedLogs: draft.stackedLogs.map(stacked => ({
      ...stacked,
      metadataValues: filledValues(stacked.metadataValues),
    })),
    queueLeftOutIds: [...draft.queueLeftOutIds].sort(),
  });
}

/**
 * Whether leaving the log form would lose something. `opened` is what the form filled in by itself; times are capped
 * at `maxSeconds` on both sides because the form pulls a future time back to now without being asked.
 */
export function hasLogDraftChanges(draft: LogDraft, opened: LogDraft, maxSeconds: number): boolean {
  return comparable(draft, maxSeconds) !== comparable(opened, maxSeconds);
}
