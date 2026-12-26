import type { JournalScreenEvent } from '../../hooks/use-journal-editor-bridge';
import type { JournalEditorCommand, JournalPlaces } from '../../journal-editor/messages';
import type { JournalRefs } from '../../types/journal';

export interface JournalEditorHandle {
  run: (command: JournalEditorCommand) => void;
}

export interface JournalEditorProps {
  /** Day of the open page. */
  date: string;
  refs: JournalRefs;
  places: JournalPlaces;
  onEvent: (event: JournalScreenEvent) => void;
  ref?: React.Ref<JournalEditorHandle>;
}
