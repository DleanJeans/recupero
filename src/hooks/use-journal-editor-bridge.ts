import { useCallback, useEffect, useRef } from 'react';
import type { JournalEditorCommand, JournalEditorEvent, JournalPlaces } from '../journal-editor/messages';
import { useJournalStore } from '../store/journal-store';
import type { JournalRefs } from '../types/journal';
import { mergeJournalText } from '../utils/journal-text-utils';
import { getJournalPage } from '../utils/journal-utils';

/** What the screen hears from the editor; the page's text goes straight to the store. */
export type JournalScreenEvent = Exclude<JournalEditorEvent, { type: 'ready' | 'change' }>;

const readText = (date: string) => getJournalPage(useJournalStore.getState().pages, date)?.text ?? '';

/**
 * Keeps the editor and the stored page the same: typing is saved, and a page that sync changed is put into the open
 * editor. When both happen at once, the two texts are merged instead of one replacing the other.
 */
export function useJournalEditorBridge(
  date: string,
  refs: JournalRefs,
  places: JournalPlaces,
  post: (command: JournalEditorCommand) => void,
  onEvent: (event: JournalScreenEvent) => void,
) {
  const ready = useRef(false);
  /** The open page and the stored text the editor was last given or sent. */
  const known = useRef({ date: '', text: '', rev: 0 });
  const latest = useRef({ date, refs, places, post, onEvent });
  latest.current = { date, refs, places, post, onEvent };

  const open = useCallback(() => {
    const now = latest.current;
    const text = readText(now.date);
    known.current = { date: now.date, text, rev: known.current.rev + 1 };
    now.post({ type: 'init', key: now.date, text, refs: now.refs, rev: known.current.rev });
    now.post({ type: 'places', ...now.places });
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new date opens its page
  useEffect(() => {
    if (ready.current) open();
  }, [date, open]);

  useEffect(() => {
    if (ready.current && known.current.date === latest.current.date) latest.current.post({ type: 'refs', refs });
  }, [refs]);

  useEffect(() => {
    if (ready.current) latest.current.post({ type: 'places', ...places });
  }, [places]);

  const giveText = useCallback((text: string) => {
    known.current = { ...known.current, text, rev: known.current.rev + 1 };
    latest.current.post({ type: 'text', text, rev: known.current.rev });
  }, []);

  useEffect(
    () =>
      useJournalStore.subscribe(() => {
        if (!ready.current || !known.current.date) return;
        const text = readText(known.current.date);
        if (text !== known.current.text) giveText(text);
      }),
    [giveText],
  );

  return useCallback(
    (event: JournalEditorEvent) => {
      if (event.type === 'ready') {
        ready.current = true;
        open();
        return;
      }
      if (event.type !== 'change') {
        latest.current.onEvent(event);
        return;
      }
      const { writePage } = useJournalStore.getState();
      // The last words of a page that was just left
      if (event.key !== known.current.date) {
        writePage(event.key, event.text);
        return;
      }
      if (event.rev === known.current.rev) {
        known.current.text = event.text;
        writePage(event.key, event.text);
        return;
      }
      // Typed before the editor had the text sync brought
      const merged = mergeJournalText(event.text, known.current.text);
      known.current.text = merged;
      writePage(event.key, merged);
      giveText(merged);
    },
    [giveText, open],
  );
}
