import type { JournalRefs } from '../types/journal';
import type { JournalLink } from '../utils/journal-text-utils';

export type JournalTool =
  | 'box'
  | 'at'
  | 'heading'
  | 'bold'
  | 'italic'
  | 'list'
  | 'outdent'
  | 'indent'
  | 'quote'
  | 'undo';

export type LinkPart = Pick<JournalLink, 'type' | 'id' | 'logId' | 'label' | 'tag' | 'word'>;

/** Words of the page that can be linked to an item. */
export interface WordRange {
  from: number;
  to: number;
  text: string;
}

/** The checkbox line the caret is in, when it has words and isn't tied to a task or behavior yet. */
export interface OpenBoxLine {
  /** Start of the line in the page. */
  pos: number;
  text: string;
}

/** Where the writer is now, and each saved place's emoji by name. */
export interface JournalPlaces {
  here: string | null;
  icons: Record<string, string>;
}

/** An "@" being typed: the words after it, and where it is. */
export interface AtQuery {
  from: number;
  query: string;
}

/** What the editor tells the app. */
export type JournalEditorEvent =
  | { type: 'ready' }
  /** `rev` is the last text from the app the editor had when this was typed. */
  | { type: 'change'; key: string; text: string; rev: number }
  | { type: 'focus'; focused: boolean }
  /** `word` is a "him" or "her" just typed; `range` is what is selected. */
  | { type: 'caret'; line: OpenBoxLine | null; at: AtQuery | null; word?: WordRange; range?: [number, number] }
  /** The Link button was pressed with words selected. */
  | { type: 'linkWord'; word: WordRange }
  /** "Open" in a linked word's name bubble. */
  | { type: 'go'; link: LinkPart }
  /** A checkbox tied to a task or behavior was tapped. The app answers with a `tick` or new `refs`. */
  | { type: 'toggle'; pos: number; link: LinkPart; on: boolean }
  /** A linked name was tapped. */
  | { type: 'open'; pos: number; link: LinkPart }
  /** A line's time, or a place heading, was tapped. `positions` are the starts of the lines it stands for. */
  | { type: 'stamp'; positions: number[]; label: string; heading: boolean }
  /** A key for the open "@" list. */
  | { type: 'listKey'; key: 'up' | 'down' | 'enter' | 'escape' };

/** What the app tells the editor. */
export type JournalEditorCommand =
  /** Opens a page. `key` is its date. */
  | { type: 'init'; key: string; text: string; refs: JournalRefs; rev: number }
  /** The page's text changed outside the editor (sync). The caret stays where it was. */
  | { type: 'text'; text: string; rev: number }
  | { type: 'refs'; refs: JournalRefs }
  | { type: 'list'; open: boolean }
  | ({ type: 'places' } & JournalPlaces)
  /** Gives these lines another place (null for none), or takes their time off. */
  | { type: 'setStamps'; positions: number[]; place: string | null; remove?: boolean }
  | { type: 'tool'; tool: JournalTool }
  /** Puts a link in place of the "@..." being typed. */
  | { type: 'insert'; from: number; link: string }
  /** Adds the task tag at the end of the checkbox line that starts at `pos`. */
  | { type: 'tagLine'; pos: number; link: string }
  /** Ticks or unticks the box of the line that holds `pos`, and sets or clears the log its behavior link remembers. */
  | { type: 'tick'; pos: number; on: boolean; logId?: string }
  | { type: 'unlink'; pos: number; label: string }
  /** Links these words, if they are still where they were, by putting `link` in their place. */
  | ({ type: 'linkWord'; link: string } & WordRange)
  | { type: 'focus' }
  | { type: 'blur' };
