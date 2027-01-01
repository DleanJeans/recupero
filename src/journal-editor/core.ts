import { defaultKeymap, history, historyKeymap, undo } from '@codemirror/commands';
import {
  Annotation,
  Compartment,
  EditorSelection,
  EditorState,
  type Extension,
  type Line,
  Prec,
  type Range,
  StateEffect,
  StateField,
  type Text,
  Transaction,
} from '@codemirror/state';
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  placeholder,
  ViewPlugin,
  type ViewUpdate,
  WidgetType,
} from '@codemirror/view';
import type { JournalRef, JournalRefs } from '../types/journal';
import {
  BOX_PATTERN,
  findJournalLinks,
  findJournalStamps,
  findTypedPronoun,
  formatJournalLink,
  formatJournalStamp,
  formatStampRange,
  formatStampTime,
  getBoxLink,
  hasJournalWords,
  type JournalLink,
  type JournalStamp,
  journalGapPx,
  journalRefKey,
  plainJournalLine,
  stripJournalStamps,
} from '../utils/journal-text-utils';
import type {
  AtQuery,
  JournalEditorCommand,
  JournalEditorEvent,
  JournalTool,
  LinkPart,
  OpenBoxLine,
  WordRange,
} from './messages';
import { journalTheme } from './theme';

/**
 * The journal's Markdown editor: one CodeMirror text whose marks are drawn as you write. It runs inside a WebView on
 * the phone and straight on the page on the web, and talks to the app only through messages. The page is always plain
 * Markdown; boxes, bullets and linked names are only drawn over it.
 */

const redraw = StateEffect.define<null>();
/** Marks edits that came from the app, so they aren't sent back as typed. */
const fromApp = Annotation.define<boolean>();
const CHANGE_DELAY_MS = 200;
/** How long a tapped box waits for the app before it can be tapped again. */
const ANSWER_WAIT_MS = 1500;
const PLACEHOLDER = 'Write whatever is on your mind.';
const LINE_START = /^(?:\s*(?:[-*] )?\[[ xX]?\] |#{1,3} |> |\s*[-*] )/;
const LIST_START = /^(\s*)([-*]|\d+\.|>) /;
/** One step of the Indent button. */
const INDENT = '  ';
/** How far one leading space moves a line to the right, in px. */
const INDENT_SPACE_PX = 12;
/** Headings and quotes only work from the very start of a line, so they aren't indented. */
const NO_INDENT = /^(#{1,3}|>) /;
const AT_QUERY = /(?:^|[\s(])@([^@\n[\]()]{0,40})$/;
const MAX_QUERY_WORDS = 4;
/** A line stamped before the place was known still gets it, up to this long after. */
const PLACE_LATE_SECONDS = 120;
const DEFAULT_PLACE_ICON = '📍';
/** The picture in a chip, in px. */
const PHOTO_PX = 18;
/** Longest run of selected text that can become a linked word. */
const MAX_WORD_LENGTH = 60;
const BUBBLE_GAP = 6;
/** The theme's own space above a line and a place heading, which the space for time is added to. */
const LINE_PADDING_PX = 1;
const PLACE_PADDING_PX = 12;

const INLINE: ReadonlyArray<[pattern: RegExp, markLength: number, className: string]> = [
  [/\*\*([^*\n]+)\*\*/g, 2, 'jr-bold'],
  [/(?<![*\w])\*([^*\s][^*\n]*)\*(?!\*)/g, 1, 'jr-italic'],
  [/(?<![_\w])_([^_\n]+)_(?!\w)/g, 1, 'jr-italic'],
  [/~~([^~\n]+)~~/g, 2, 'jr-strike'],
  [/`([^`\n]+)`/g, 1, 'jr-code'],
];

const linkPart = ({ type, id, logId, label, tag, word }: JournalLink): LinkPart => ({
  type,
  id,
  logId,
  label,
  tag,
  ...(word ? { word } : {}),
});

/** An item's picture, cropped as its icon is. Falls back to the emoji when it can't be loaded. */
function photoElement(
  { uri, x = 0.5, y = 0.5, zoom = 1, rotation = 0 }: NonNullable<JournalRef['image']>,
  icon: string,
) {
  const box = document.createElement('span');
  box.className = 'jr-photo';
  const img = document.createElement('img');
  img.alt = '';
  img.onload = () => {
    const scale = (PHOTO_PX / Math.min(img.naturalWidth, img.naturalHeight)) * zoom;
    const width = img.naturalWidth * scale;
    const height = img.naturalHeight * scale;
    Object.assign(img.style, {
      width: `${width}px`,
      height: `${height}px`,
      left: `${PHOTO_PX / 2 - x * width}px`,
      top: `${PHOTO_PX / 2 - y * height}px`,
      transformOrigin: `${x * width}px ${y * height}px`,
      transform: `rotate(${rotation}deg)`,
    });
  };
  img.onerror = () => box.replaceWith(icon);
  img.src = uri;
  box.appendChild(img);
  return box;
}

/** The emoji or picture in front of a name. */
const iconNodes = (ref: JournalRef | undefined): (Node | string)[] => {
  if (ref?.image) return [photoElement(ref.image, ref.icon), ' '];
  return ref?.icon ? [`${ref.icon} `] : [];
};

/** A line with words gets a time, unless it is a heading. */
const takesStamp = (text: string) => !/^#{1,3} /.test(text) && hasJournalWords(text) && !findJournalStamps(text).length;

/**
 * Changes that leave at most one time on a line, at its end, and none on a line with no words left.
 * `carry` says which line's time belongs to another line, by line number.
 */
function tidyStamps(doc: Text, carry: ReadonlyMap<number, number> = new Map()) {
  const tokens = new Map<number, string>();
  for (let n = 1; n <= doc.lines; n++) {
    const stamp = findJournalStamps(doc.line(n).text)[0];
    const target = carry.get(n) ?? n;
    if (stamp && !tokens.has(target) && hasJournalWords(doc.line(target).text)) {
      tokens.set(target, formatJournalStamp(stamp));
    }
  }
  const changes: { from: number; to?: number; insert?: string }[] = [];
  for (let n = 1; n <= doc.lines; n++) {
    const line = doc.line(n);
    const stamps = findJournalStamps(line.text);
    const token = tokens.get(n);
    if (stamps.length === 1 && token && line.text.slice(stamps[0].index) === token) continue;
    for (const { index, length } of stamps) changes.push({ from: line.from + index, to: line.from + index + length });
    if (token) changes.push({ from: line.to, insert: token });
  }
  return changes;
}

/** When a stamped line is split, its time stays with the first words. */
function carriedStamps(tr: Transaction): Map<number, number> {
  const carry = new Map<number, number>();
  const old = tr.startState.doc;
  for (let n = 1; n <= old.lines; n++) {
    const line = old.line(n);
    const stamp = findJournalStamps(line.text)[0];
    if (!stamp || !tr.changes.touchesRange(line.from, line.to)) continue;
    const first = tr.newDoc.lineAt(tr.changes.mapPos(line.from, -1));
    const holder = tr.newDoc.lineAt(tr.changes.mapPos(line.from + stamp.index, 1));
    if (holder.number <= first.number || findJournalStamps(first.text).length) continue;
    if (hasJournalWords(first.text) && findJournalStamps(holder.text).some(item => item.at === stamp.at)) {
      carry.set(holder.number, first.number);
    }
  }
  return carry;
}

/** The caret stays in front of a line's time, so typing goes before it. */
function keepCaretBefore(tr: Transaction) {
  if (!tr.selection) return tr;
  const clamp = (pos: number) => {
    const line = tr.newDoc.lineAt(pos);
    const stamp = findJournalStamps(line.text)[0];
    return stamp ? Math.min(pos, line.from + stamp.index) : pos;
  };
  const { anchor, head, empty } = tr.newSelection.main;
  const before = tr.startState.selection.main.head;
  let nextHead = clamp(head);
  // Stepping right from the end of the words goes to the next line
  const stuck = empty && nextHead === before && head > before && !tr.isUserEvent('select.pointer');
  if (stuck && tr.newDoc.lineAt(head).to < tr.newDoc.length) nextHead = tr.newDoc.lineAt(head).to + 1;
  const nextAnchor = empty ? nextHead : clamp(anchor);
  if (nextHead === head && nextAnchor === anchor) return tr;
  return [tr, { selection: EditorSelection.single(nextAnchor, nextHead) }];
}

const keepStamps = EditorState.transactionFilter.of(tr => {
  if (!tr.docChanged) return keepCaretBefore(tr);
  if (tr.annotation(fromApp)) return tr;
  const changes = tidyStamps(tr.newDoc, carriedStamps(tr));
  return changes.length ? [tr, { changes, sequential: true }] : tr;
});

/** The time of the closest stamped line above line `n`. */
function stampBefore(doc: Text, n: number): number | undefined {
  for (let i = n - 1; i >= 1; i--) {
    const stamp = findJournalStamps(doc.line(i).text)[0];
    if (stamp) return stamp.at;
  }
  return undefined;
}

/** Lines that follow each other with the same place: one stay there. Lines without a time don't break it. */
interface Visit {
  /** Extra space above its heading, for the time since the line before. */
  gap: number;
  place: string;
  /** Starts of its lines. */
  positions: number[];
  first: number;
  last: number;
}

function readVisits(doc: Text): Visit[] {
  const visits: Visit[] = [];
  let current: Visit | undefined;
  for (let n = 1; n <= doc.lines; n++) {
    const line = doc.line(n);
    const stamp = findJournalStamps(line.text)[0];
    if (!stamp) continue;
    if (!stamp.place) current = undefined;
    else if (current?.place === stamp.place) {
      current.positions.push(line.from);
      current.first = Math.min(current.first, stamp.at);
      current.last = Math.max(current.last, stamp.at);
    } else {
      const gap = journalGapPx(stampBefore(doc, n), stamp.at);
      current = { gap, place: stamp.place, positions: [line.from], first: stamp.at, last: stamp.at };
      visits.push(current);
    }
  }
  return visits;
}

export interface JournalEditor {
  run: (command: JournalEditorCommand) => void;
  destroy: () => void;
}

export function createJournalEditor(parent: HTMLElement, send: (event: JournalEditorEvent) => void): JournalEditor {
  let refs: JournalRefs = {};
  let key = '';
  let rev = 0;
  let listOpen = false;
  /** Position of an "@" whose list was closed with Escape. */
  let dismissedAt = -1;
  let changeTimer: ReturnType<typeof setTimeout> | null = null;
  let lastCaret = '';
  /** The box waiting for the app's answer: a second tap would log its behavior twice. */
  let waiting: { pos: number; at: number } | null = null;
  const undoHistory = new Compartment();
  let here: string | null = null;
  let placeIcons: Record<string, string> = {};
  /** New lines waiting for their time: it is written once the keyboard has finished the word. */
  let pending: { pos: number; at: number }[] = [];
  /** Times written before the place was known. */
  const unplaced = new Set<number>();
  let stampTimer: ReturnType<typeof setTimeout> | null = null;

  const refOf = (link: Pick<JournalLink, 'type' | 'id'>): JournalRef | undefined =>
    refs[journalRefKey(link.type, link.id)];

  /** A box tied to a task shows the task's own state; any other box shows its mark. */
  const isTicked = (line: string): boolean => {
    const link = getBoxLink(line);
    const ref = link?.type === 'task' ? refOf(link) : undefined;
    return ref && !ref.gone ? ref.done === true : /x/i.test(line.match(BOX_PATTERN)?.[2] ?? '');
  };

  class BoxWidget extends WidgetType {
    readonly on: boolean;
    constructor(on: boolean) {
      super();
      this.on = on;
    }
    eq(other: BoxWidget) {
      return other.on === this.on;
    }
    toDOM(target: EditorView) {
      const box = document.createElement('span');
      box.className = this.on ? 'jr-box jr-on' : 'jr-box';
      box.setAttribute('role', 'checkbox');
      box.setAttribute('aria-checked', String(this.on));
      box.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
      // Keeps the caret and the keyboard as they are
      box.onmousedown = event => event.preventDefault();
      box.onclick = () => tapBox(target, target.posAtDOM(box));
      return box;
    }
    ignoreEvent() {
      return true;
    }
  }

  class BulletWidget extends WidgetType {
    eq() {
      return true;
    }
    toDOM() {
      const bullet = document.createElement('span');
      bullet.className = 'jr-bullet';
      bullet.textContent = '•';
      return bullet;
    }
  }

  // ── The name bubble of a linked word ──

  let bubble: { element: HTMLElement; pinned: boolean } | null = null;

  function closeBubble() {
    bubble?.element.remove();
    bubble = null;
  }

  /** Puts `insert` where the link that starts at `pos` is. */
  function replaceLink(pos: number, insert: (link: JournalLink) => string) {
    const line = view.state.doc.lineAt(Math.min(pos, view.state.doc.length));
    const link = findJournalLinks(line.text).find(item => line.from + item.at === pos);
    if (link) view.dispatch({ changes: { from: pos, to: pos + link.length, insert: insert(link) } });
  }

  /** Who or what a linked word stands for. A pinned bubble (a tap) also has its actions. */
  function showBubble(chip: HTMLElement, link: JournalLink, pinned: boolean) {
    closeBubble();
    const ref = refOf(link);
    const gone = ref?.gone === true;
    const element = document.createElement('div');
    element.className = 'jr-bubble';
    element.setAttribute('role', pinned ? 'dialog' : 'tooltip');
    const name = document.createElement('div');
    name.className = 'jr-bubble-name';
    name.append(...(gone ? [`Deleted ${link.type}`] : [...iconNodes(ref), ref?.label ?? link.label]));
    element.appendChild(name);
    if (pinned) {
      const actions = document.createElement('div');
      actions.className = 'jr-bubble-actions';
      const add = (label: string, run: (pos: number) => void) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onmousedown = event => event.preventDefault();
        button.onclick = () => {
          const pos = view.posAtDOM(chip);
          closeBubble();
          run(pos);
        };
        actions.appendChild(button);
      };
      if (!gone) {
        add('Open', () => send({ type: 'go', link: linkPart(link) }));
        if (!ref?.private) {
          add('Show name', pos =>
            replaceLink(pos, old => formatJournalLink(old.type, old.id, ref?.label || old.label, old.logId)),
          );
        }
      }
      add('Unlink', pos => replaceLink(pos, old => old.label));
      element.appendChild(actions);
    }
    view.dom.appendChild(element);
    bubble = { element, pinned };
    // Above the word, or under it on the first lines
    const page = view.dom.getBoundingClientRect();
    const word = chip.getBoundingClientRect();
    const above = word.top - page.top - element.offsetHeight - BUBBLE_GAP;
    const left = Math.min(word.left - page.left, page.width - element.offsetWidth - BUBBLE_GAP);
    element.style.left = `${Math.max(BUBBLE_GAP, left)}px`;
    element.style.top = `${above >= 0 ? above : word.bottom - page.top + BUBBLE_GAP}px`;
  }

  const canHover = () => window.matchMedia?.('(hover: hover)').matches === true;

  /** A tap anywhere else closes the bubble. */
  const onOutside = (event: Event) => {
    const target = event.target as HTMLElement;
    if (bubble && !bubble.element.contains(target) && !target.closest?.('.jr-word')) closeBubble();
  };

  class LinkWidget extends WidgetType {
    readonly link: JournalLink;
    readonly ref: JournalRef | undefined;
    readonly text: string;
    readonly gone: boolean;
    constructor(link: JournalLink) {
      super();
      const ref = refOf(link);
      this.link = link;
      this.ref = ref;
      this.gone = ref?.gone === true;
      if (link.tag) this.text = this.gone ? 'Deleted task' : ref?.done ? '✓ Done' : `✅ ${ref?.note ?? 'Task'}`;
      else if (link.word) this.text = ref?.private ? ref.label : link.label;
      else this.text = ref && !this.gone ? ref.label : link.label;
    }
    eq(other: LinkWidget) {
      return (
        other.text === this.text &&
        other.gone === this.gone &&
        other.ref?.icon === this.ref?.icon &&
        JSON.stringify(other.ref?.image) === JSON.stringify(this.ref?.image) &&
        other.ref?.label === this.ref?.label &&
        other.link.word === this.link.word &&
        other.link.id === this.link.id &&
        other.link.type === this.link.type &&
        other.link.logId === this.link.logId
      );
    }
    toDOM(target: EditorView) {
      const { link } = this;
      const chip = document.createElement('span');
      chip.className = `jr-${link.type}${link.tag ? ' jr-tag' : ''}${link.word ? ' jr-word' : ''}${this.gone ? ' jr-gone' : ''}`;
      chip.append(...(link.tag ? [] : iconNodes(this.ref)), this.text);
      chip.setAttribute('role', 'button');
      chip.onmousedown = event => event.preventDefault();
      if (!link.word) {
        chip.onclick = () => send({ type: 'open', pos: target.posAtDOM(chip), link: linkPart(link) });
        return chip;
      }
      chip.onclick = () => showBubble(chip, link, true);
      chip.onmouseenter = () => {
        if (canHover() && !bubble?.pinned) showBubble(chip, link, false);
      };
      chip.onmouseleave = () => {
        if (bubble && !bubble.pinned) closeBubble();
      };
      return chip;
    }
    ignoreEvent() {
      return true;
    }
  }

  class TimeWidget extends WidgetType {
    readonly text: string;
    constructor(text: string) {
      super();
      this.text = text;
    }
    eq(other: TimeWidget) {
      return other.text === this.text;
    }
    toDOM(target: EditorView) {
      const time = document.createElement('span');
      time.className = 'jr-time';
      time.textContent = this.text;
      time.setAttribute('role', 'button');
      time.onmousedown = event => event.preventDefault();
      time.onclick = () => {
        const line = target.state.doc.lineAt(target.posAtDOM(time));
        const place = findJournalStamps(line.text)[0]?.place;
        const label = place ? `${this.text} · ${place}` : this.text;
        send({ type: 'stamp', positions: [line.from], label, heading: false });
      };
      return time;
    }
    ignoreEvent() {
      return true;
    }
  }

  class PlaceWidget extends WidgetType {
    readonly icon: string;
    readonly label: string;
    readonly gap: number;
    constructor(visit: Visit) {
      super();
      this.gap = visit.gap;
      this.icon = placeIcons[visit.place] ?? DEFAULT_PLACE_ICON;
      this.label = `${visit.place} · ${formatStampRange(visit.first, visit.last, key)}`;
    }
    eq(other: PlaceWidget) {
      return other.icon === this.icon && other.label === this.label && other.gap === this.gap;
    }
    toDOM(target: EditorView) {
      const row = document.createElement('div');
      row.className = 'jr-place';
      if (this.gap) row.style.paddingTop = `${PLACE_PADDING_PX + this.gap}px`;
      const button = document.createElement('span');
      button.className = 'jr-place-button';
      button.textContent = `${this.icon} ${this.label}`;
      button.setAttribute('role', 'button');
      button.onmousedown = event => event.preventDefault();
      button.onclick = () => {
        const from = target.state.doc.lineAt(target.posAtDOM(row)).from;
        const visit = readVisits(target.state.doc).find(item => item.positions[0] === from);
        if (visit) send({ type: 'stamp', positions: visit.positions, label: this.label, heading: true });
      };
      row.appendChild(button);
      return row;
    }
    ignoreEvent() {
      return true;
    }
  }

  const drawPlaces = (state: EditorState): DecorationSet =>
    Decoration.set(
      readVisits(state.doc).map(visit =>
        Decoration.widget({ widget: new PlaceWidget(visit), block: true, side: -1 }).range(visit.positions[0]),
      ),
    );

  // Headings stand on their own lines, which CodeMirror only takes from a state field
  const places = StateField.define<DecorationSet>({
    create: drawPlaces,
    update: (set, tr) => (tr.docChanged || tr.effects.some(effect => effect.is(redraw)) ? drawPlaces(tr.state) : set),
    provide: field => EditorView.decorations.from(field),
  });

  function decorate(target: EditorView): { drawn: DecorationSet; solid: DecorationSet } {
    const drawn: Range<Decoration>[] = [];
    const solid: Range<Decoration>[] = [];
    const { doc, selection } = target.state;
    const { from: selFrom, to: selTo } = selection.main;
    const hidden = Decoration.replace({});
    const mark = Decoration.mark({ class: 'jr-mark' });
    // Marks show again while the caret touches them, so they can be edited
    const touched = (from: number, to: number) => target.hasFocus && selFrom <= to && selTo >= from;
    const headed = new Set(readVisits(doc).map(visit => visit.positions[0]));

    /** When the line was written, or for a line still waiting for its time, when it will say it was. */
    const writtenAt = (line: Line, stamp: JournalStamp | undefined): number | undefined => {
      if (stamp) return stamp.at;
      const waits = pending.find(item => doc.lineAt(Math.min(item.pos, doc.length)).from === line.from);
      if (waits) return takesStamp(line.text) ? waits.at : undefined;
      // The empty line under the caret leaves the space already, so the first letter doesn't move it
      const caretOnEmpty = target.hasFocus && selFrom === selTo && selFrom >= line.from && selFrom <= line.to;
      return caretOnEmpty && !hasJournalWords(line.text) ? Math.floor(Date.now() / 1000) : undefined;
    };

    for (const visible of target.visibleRanges) {
      for (let pos = visible.from; pos <= visible.to; ) {
        const line = doc.lineAt(pos);
        const { text, from } = line;
        pos = line.to + 1;
        const taken: [number, number][] = [];
        const replace = (start: number, end: number, widget: WidgetType) => {
          const range = Decoration.replace({ widget }).range(from + start, from + end);
          drawn.push(range);
          solid.push(range);
          taken.push([start, end]);
        };
        const lineClass = (className: string) => drawn.push(Decoration.line({ class: className }).range(from));
        const at = headed.has(from) ? undefined : writtenAt(line, findJournalStamps(text)[0]);
        const gap = at == null ? 0 : journalGapPx(stampBefore(doc, line.number), at);
        if (gap) {
          const style = `padding-top: ${LINE_PADDING_PX + gap}px`;
          drawn.push(Decoration.line({ attributes: { style } }).range(from));
        }
        const lead = text.match(/^[ \t]+/)?.[0];
        if (lead) {
          // Wider than plain spaces, and wrapped lines follow
          const width = lead.replaceAll('\t', '    ').length * INDENT_SPACE_PX;
          const style = `--jr-indent: ${width}px`;
          drawn.push(Decoration.line({ class: 'jr-indented', attributes: { style } }).range(from));
          drawn.push(Decoration.mark({ class: 'jr-indent' }).range(from, from + lead.length));
        }
        const links = findJournalLinks(text);
        const stamp = findJournalStamps(text)[0];
        const box = text.match(BOX_PATTERN);
        const bullet = box ? null : text.match(/^(\s*)[-*] /);
        const heading = text.match(/^(#{1,3}) /);
        const quote = text.match(/^> /);
        if (box) {
          const on = isTicked(text);
          lineClass('jr-item');
          replace(box[1].length, box[0].length, new BoxWidget(on));
          const tag = links.find(link => link.tag);
          const end = text.slice(0, tag?.at ?? stamp?.index).trimEnd().length;
          if (on && end > box[0].length) {
            drawn.push(Decoration.mark({ class: 'jr-done' }).range(from + box[0].length, from + end));
          }
        } else if (bullet) {
          lineClass('jr-item');
          replace(bullet[1].length, bullet[0].length, new BulletWidget());
        } else if (heading || quote) {
          const length = (heading ?? quote)?.[0].length ?? 0;
          lineClass(heading ? `jr-h${heading[1].length}` : 'jr-quote');
          drawn.push((touched(from, line.to) ? mark : hidden).range(from, from + length));
          taken.push([0, length]);
        }
        for (const link of links) replace(link.at, link.at + link.length, new LinkWidget(link));
        if (stamp) {
          lineClass('jr-stamped');
          replace(stamp.index, stamp.index + stamp.length, new TimeWidget(formatStampTime(stamp.at, key)));
        }

        const isFree = (start: number, end: number) => !taken.some(([a, b]) => start < b && end > a);
        for (const [pattern, size, className] of INLINE) {
          for (const match of text.matchAll(pattern)) {
            const start = match.index;
            const end = start + match[0].length;
            if (!isFree(start, start + size) || !isFree(end - size, end)) continue;
            drawn.push(Decoration.mark({ class: className }).range(from + start + size, from + end - size));
            const look = touched(from + start, from + end) ? mark : hidden;
            drawn.push(look.range(from + start, from + start + size), look.range(from + end - size, from + end));
            taken.push([start, start + size], [end - size, end]);
          }
        }
      }
    }
    return { drawn: Decoration.set(drawn, true), solid: Decoration.set(solid, true) };
  }

  const drawing = ViewPlugin.fromClass(
    class {
      drawn: DecorationSet;
      solid: DecorationSet;
      constructor(target: EditorView) {
        const { drawn, solid } = decorate(target);
        this.drawn = drawn;
        this.solid = solid;
      }
      update(update: ViewUpdate) {
        // Before drawing, so the space above a new line stays while it waits for its time
        for (const tr of update.transactions) noteNewLines(tr);
        const asked = update.transactions.some(tr => tr.effects.some(effect => effect.is(redraw)));
        if (asked || update.docChanged || update.selectionSet || update.viewportChanged || update.focusChanged) {
          const { drawn, solid } = decorate(update.view);
          this.drawn = drawn;
          this.solid = solid;
        }
      }
    },
    {
      decorations: plugin => plugin.drawn,
      // Boxes, bullets and names are stepped over and deleted as one
      provide: plugin => EditorView.atomicRanges.of(target => target.plugin(plugin)?.solid ?? Decoration.none),
    },
  );

  // ── Typing ──

  /** Enter keeps a checklist, list or quote going, and ends it on an empty line. */
  function enter(target: EditorView): boolean {
    const { head, empty } = target.state.selection.main;
    if (!empty) return false;
    const line = target.state.doc.lineAt(head);
    const box = line.text.match(BOX_PATTERN);
    const start = box ?? line.text.match(LIST_START);
    if (!start || head < line.from + start[0].length) return false;
    if (!stripJournalStamps(line.text).slice(start[0].length).trim()) {
      target.dispatch({ changes: { from: line.from, to: line.to }, userEvent: 'delete' });
      return true;
    }
    const number = Number.parseInt(start[2], 10);
    const next = box ? `${start[1]}- [ ] ` : number >= 0 ? `${start[1]}${number + 1}. ` : start[0];
    target.dispatch({
      changes: { from: head, insert: `\n${next}` },
      selection: { anchor: head + 1 + next.length },
      scrollIntoView: true,
      userEvent: 'input',
    });
    return true;
  }

  function wrap(target: EditorView, mark: string): boolean {
    const { from, to } = target.state.selection.main;
    target.dispatch({
      changes: { from, to, insert: mark + target.state.sliceDoc(from, to) + mark },
      selection: { anchor: from + mark.length, head: to + mark.length },
      userEvent: 'input',
    });
    return true;
  }

  /** Puts a mark at the start of the caret's line in place of the one it has, or takes it off. */
  function setLineStart(start: string, has: RegExp) {
    const { head } = view.state.selection.main;
    const line = view.state.doc.lineAt(head);
    const lead = line.text.match(/^\s*/)?.[0] ?? '';
    const rest = line.text.slice(lead.length);
    const old = rest.match(LINE_START)?.[0] ?? '';
    const next = has.test(rest) ? '' : start;
    // Boxes and bullets stay indented; a heading or quote goes back to the start of the line
    const from = line.from + (NO_INDENT.test(next) ? 0 : lead.length);
    const to = line.from + lead.length + old.length;
    view.dispatch({
      changes: { from, to, insert: next },
      selection: { anchor: Math.max(from + next.length, head + next.length - (to - from)) },
      userEvent: 'input',
    });
  }

  /** Moves the caret's line, or every selected line, one step right or left. */
  function shiftLines(tool: 'indent' | 'outdent') {
    const { doc, selection } = view.state;
    const { from, to } = selection.main;
    const first = doc.lineAt(from).number;
    const end = doc.lineAt(to);
    // A selection that stops at the start of a line doesn't take that line with it
    const last = to > from && to === end.from ? end.number - 1 : end.number;
    const changes: { from: number; to?: number; insert?: string }[] = [];
    for (let n = first; n <= last; n++) {
      const line = doc.line(n);
      if (NO_INDENT.test(line.text) || (first !== last && !line.text)) continue;
      if (tool === 'indent') changes.push({ from: line.from, insert: INDENT });
      else {
        const step = line.text.match(/^(\t| {1,2})/)?.[0];
        if (step) changes.push({ from: line.from, to: line.from + step.length });
      }
    }
    if (!changes.length) return;
    const set = view.state.changes(changes);
    view.dispatch({
      changes: set,
      selection: selection.map(set, 1),
      scrollIntoView: true,
      userEvent: tool === 'indent' ? 'input.indent' : 'delete.dedent',
    });
  }

  function runTool(tool: JournalTool) {
    if (tool === 'box') setLineStart('- [ ] ', BOX_PATTERN);
    else if (tool === 'heading') setLineStart('## ', /^#{1,3} /);
    else if (tool === 'list') setLineStart('- ', /^\s*[-*] (?!\[[ xX]?\] )/);
    else if (tool === 'indent' || tool === 'outdent') shiftLines(tool);
    else if (tool === 'quote') setLineStart('> ', /^> /);
    else if (tool === 'bold') wrap(view, '**');
    else if (tool === 'italic') wrap(view, '*');
    else if (tool === 'undo') undo(view);
    else {
      const { from, to } = view.state.selection.main;
      if (from !== to) {
        const word = readSelectedWord();
        if (word) send({ type: 'linkWord', word });
        return;
      }
      const insert = /\S/.test(view.state.sliceDoc(Math.max(0, from - 1), from)) ? ' @' : '@';
      dismissedAt = -1;
      view.dispatch({ changes: { from, to, insert }, selection: { anchor: from + insert.length }, userEvent: 'input' });
    }
  }

  /** The selected words, when they can be linked: on one line, with no link or time among them. */
  function readSelectedWord(): WordRange | null {
    const { from, to } = view.state.selection.main;
    const raw = view.state.sliceDoc(from, to);
    const text = raw.trim();
    const start = from + raw.indexOf(text);
    const end = start + text.length;
    const line = view.state.doc.lineAt(start);
    if (!text || end > line.to || text.length > MAX_WORD_LENGTH || /[[\]<>]/.test(text)) return null;
    const taken = [...findJournalLinks(line.text).map(link => [link.at, link.length])];
    for (const stamp of findJournalStamps(line.text)) taken.push([stamp.index, stamp.length]);
    const overlaps = taken.some(([at, length]) => start < line.from + at + length && end > line.from + at);
    return overlaps ? null : { from: start, to: end, text };
  }

  const listKey = (name: 'up' | 'down' | 'enter' | 'escape') => () => {
    if (!listOpen) return false;
    if (name === 'escape') {
      dismissedAt = readAt()?.from ?? -1;
      listOpen = false;
    }
    send({ type: 'listKey', key: name });
    if (name === 'escape') sendCaret();
    return true;
  };

  const keys = Prec.highest(
    keymap.of([
      { key: 'Enter', run: target => listKey('enter')() || enter(target) },
      { key: 'Tab', run: listKey('enter') },
      { key: 'ArrowDown', run: listKey('down') },
      { key: 'ArrowUp', run: listKey('up') },
      { key: 'Escape', run: listKey('escape') },
      { key: 'Mod-b', run: target => wrap(target, '**') },
      { key: 'Mod-i', run: target => wrap(target, '*') },
    ]),
  );

  // ── Boxes and links ──

  function setBox(pos: number, on: boolean, change?: { from: number; to: number; insert: string }) {
    const line = view.state.doc.lineAt(Math.min(pos, view.state.doc.length));
    const box = line.text.match(BOX_PATTERN);
    if (!box) return;
    const changes = [{ from: line.from, to: line.from + box[0].length, insert: `${box[1]}- [${on ? 'x' : ' '}] ` }];
    view.dispatch({ changes: change ? [...changes, change] : changes });
  }

  function tapBox(target: EditorView, pos: number) {
    const line = target.state.doc.lineAt(pos);
    const link = getBoxLink(line.text);
    const on = !isTicked(line.text);
    if (!link || refOf(link)?.gone) {
      setBox(pos, on);
      return;
    }
    if (waiting?.pos === line.from && Date.now() - waiting.at < ANSWER_WAIT_MS) return;
    waiting = { pos: line.from, at: Date.now() };
    send({ type: 'toggle', pos: line.from, link: linkPart(link), on });
  }

  /** Writes the ticks of linked tasks into the text, so the Markdown says what the screen shows. */
  function writeTicks() {
    const { doc } = view.state;
    const changes: { from: number; to: number; insert: string }[] = [];
    for (let n = 1; n <= doc.lines; n++) {
      const line = doc.line(n);
      const box = line.text.match(BOX_PATTERN);
      if (!box || getBoxLink(line.text)?.type !== 'task') continue;
      const on = isTicked(line.text);
      if (on === /x/i.test(box[2])) continue;
      changes.push({ from: line.from, to: line.from + box[0].length, insert: `${box[1]}- [${on ? 'x' : ' '}] ` });
    }
    view.dispatch({ changes, effects: redraw.of(null), annotations: Transaction.addToHistory.of(false) });
  }

  // ── Times and places ──

  /** Notes the lines an edit started: typed on an empty line, or put in whole. */
  function noteNewLines(tr: Transaction) {
    pending = pending.map(item => ({ ...item, pos: tr.changes.mapPos(item.pos, -1) }));
    if (!tr.docChanged || tr.annotation(fromApp) || !tr.isUserEvent('input')) return;
    const old = tr.startState.doc;
    const doc = tr.newDoc;
    const at = Math.floor(Date.now() / 1000);
    tr.changes.iterChangedRanges((fromA, toA, fromB, toB) => {
      let wasEmpty = true;
      for (let n = old.lineAt(fromA).number; n <= old.lineAt(toA).number; n++) {
        if (hasJournalWords(old.line(n).text)) wasEmpty = false;
      }
      for (let n = doc.lineAt(fromB).number; n <= doc.lineAt(toB).number; n++) {
        const line = doc.line(n);
        const isNew = wasEmpty || (line.from > fromB && line.to <= toB);
        if (!isNew || !takesStamp(line.text)) continue;
        if (!pending.some(item => doc.lineAt(item.pos).from === line.from)) pending.push({ pos: line.from, at });
      }
    });
  }

  /** Writes the waiting times, and the place of times that didn't have it yet. */
  function writeStamps(force = false) {
    // Changing the line while the keyboard is still composing a word can double its letters on Android
    if (view.composing && !force) return;
    const { doc } = view.state;
    const changes: { from: number; to?: number; insert: string }[] = [];
    const done = new Set<number>();
    for (const { pos, at } of pending) {
      const line = doc.lineAt(Math.min(pos, doc.length));
      if (done.has(line.from) || !takesStamp(line.text)) continue;
      done.add(line.from);
      if (!here) unplaced.add(at);
      changes.push({ from: line.to, insert: formatJournalStamp({ at, place: here ?? undefined }) });
    }
    pending = [];
    if (here && unplaced.size) {
      const now = Date.now() / 1000;
      for (let n = 1; n <= doc.lines; n++) {
        const line = doc.line(n);
        const stamp = findJournalStamps(line.text)[0];
        if (!stamp || stamp.place || !unplaced.has(stamp.at) || now - stamp.at > PLACE_LATE_SECONDS) continue;
        const from = line.from + stamp.index;
        changes.push({ from, to: from + stamp.length, insert: formatJournalStamp({ at: stamp.at, place: here }) });
      }
      unplaced.clear();
    }
    if (changes.length) view.dispatch({ changes, annotations: Transaction.addToHistory.of(false) });
  }

  /** Undo skips the filter that keeps times in order. */
  function tidyAfterUndo() {
    const changes = tidyStamps(view.state.doc);
    if (changes.length) view.dispatch({ changes, annotations: Transaction.addToHistory.of(false) });
  }

  function setStamps(positions: number[], place: string | null, remove?: boolean) {
    const { doc } = view.state;
    const changes: { from: number; to: number; insert: string }[] = [];
    for (const pos of positions) {
      const line = doc.lineAt(Math.min(pos, doc.length));
      const stamp = findJournalStamps(line.text)[0];
      if (!stamp) continue;
      unplaced.delete(stamp.at);
      const from = line.from + stamp.index;
      const insert = remove ? '' : formatJournalStamp({ at: stamp.at, place: place ?? undefined });
      changes.push({ from, to: from + stamp.length, insert });
    }
    view.dispatch({ changes, userEvent: 'stamp' });
  }

  // ── Telling the app ──

  function readAt(): AtQuery | null {
    const { head, empty } = view.state.selection.main;
    if (!empty || !view.hasFocus) return null;
    const line = view.state.doc.lineAt(head);
    const query = line.text.slice(0, head - line.from).match(AT_QUERY)?.[1];
    if (query == null || query.startsWith(' ') || /[.!?,;:] /.test(query)) return null;
    if (query.split(' ').length > MAX_QUERY_WORDS) return null;
    return { from: head - query.length - 1, query };
  }

  function readOpenBox(): OpenBoxLine | null {
    if (!view.hasFocus) return null;
    const line = view.state.doc.lineAt(view.state.selection.main.head);
    if (!BOX_PATTERN.test(line.text) || getBoxLink(line.text)) return null;
    const text = plainJournalLine(line.text);
    return text ? { pos: line.from, text } : null;
  }

  /** A "him" or "her" right before the caret. */
  function readPronoun(): WordRange | undefined {
    const { head, empty } = view.state.selection.main;
    if (!empty || !view.hasFocus) return undefined;
    const line = view.state.doc.lineAt(head);
    const found = findTypedPronoun(line.text.slice(0, head - line.from));
    if (!found || /^[\p{L}\p{N}]/u.test(line.text.slice(head - line.from))) return undefined;
    const from = line.from + found.at;
    return { from, to: from + found.word.length, text: found.word };
  }

  function sendCaret() {
    let at = readAt();
    if (!at) dismissedAt = -1;
    else if (at.from === dismissedAt) at = null;
    const { from, to, empty } = view.state.selection.main;
    const word = at ? undefined : readPronoun();
    const event: JournalEditorEvent = {
      type: 'caret',
      line: readOpenBox(),
      at,
      ...(word ? { word } : {}),
      ...(!empty && view.hasFocus ? { range: [from, to] as [number, number] } : {}),
    };
    const text = JSON.stringify(event);
    if (text === lastCaret) return;
    lastCaret = text;
    send(event);
  }

  function sendChange() {
    if (!changeTimer) return;
    clearTimeout(changeTimer);
    changeTimer = null;
    send({ type: 'change', key, text: view.state.doc.toString(), rev });
  }

  const watch = EditorView.updateListener.of(update => {
    if (update.docChanged || update.selectionSet || update.geometryChanged) closeBubble();
    for (const tr of update.transactions) {
      if (tr.isUserEvent('undo') || tr.isUserEvent('redo')) setTimeout(tidyAfterUndo, 0);
    }
    if (pending.length && !stampTimer) {
      stampTimer = setTimeout(() => {
        stampTimer = null;
        writeStamps();
      }, 0);
    }
    const typed = update.transactions.some(tr => tr.docChanged && !tr.annotation(fromApp));
    if (typed && !changeTimer) changeTimer = setTimeout(sendChange, CHANGE_DELAY_MS);
    if (update.focusChanged) {
      if (!update.view.hasFocus) {
        sendChange();
        // Leaving the page also ends a word the keyboard was still composing
        setTimeout(() => {
          writeStamps(true);
          sendChange();
        }, 0);
      }
      send({ type: 'focus', focused: update.view.hasFocus });
    }
    if (update.docChanged || update.selectionSet || update.focusChanged) sendCaret();
  });

  const extensions: Extension = [
    keys,
    undoHistory.of(history()),
    keymap.of([...historyKeymap, ...defaultKeymap]),
    EditorView.lineWrapping,
    drawing,
    places,
    keepStamps,
    EditorView.domEventHandlers({
      compositionend: () => {
        setTimeout(writeStamps, 50);
      },
    }),
    journalTheme,
    watch,
    placeholder(PLACEHOLDER),
    EditorView.contentAttributes.of({
      'aria-label': 'Journal page',
      autocapitalize: 'sentences',
      autocorrect: 'on',
      spellcheck: 'true',
    }),
  ];
  const makeState = (text: string) =>
    EditorState.create({ doc: text, selection: EditorSelection.cursor(text.length), extensions });

  const view: EditorView = new EditorView({ parent, state: makeState('') });

  /** Replaces only the part that differs, so the caret stays with its words. */
  function setText(text: string) {
    const now = view.state.doc.toString();
    if (now === text) return;
    let start = 0;
    while (start < now.length && start < text.length && now[start] === text[start]) start++;
    let end = 0;
    const most = Math.min(now.length, text.length) - start;
    while (end < most && now[now.length - 1 - end] === text[text.length - 1 - end]) end++;
    view.dispatch({
      changes: { from: start, to: now.length - end, insert: text.slice(start, text.length - end) },
      annotations: [fromApp.of(true), Transaction.addToHistory.of(false)],
    });
  }

  function run(command: JournalEditorCommand) {
    const { doc, selection } = view.state;
    const { head } = selection.main;
    switch (command.type) {
      case 'init':
        writeStamps(true);
        sendChange();
        pending = [];
        unplaced.clear();
        key = command.key;
        rev = command.rev;
        refs = command.refs;
        closeBubble();
        listOpen = false;
        lastCaret = '';
        view.setState(makeState(command.text));
        view.dispatch({ effects: EditorView.scrollIntoView(command.text.length) });
        writeTicks();
        sendCaret();
        break;
      case 'text':
        rev = command.rev;
        setText(command.text);
        break;
      case 'refs':
        waiting = null;
        refs = command.refs;
        writeTicks();
        break;
      case 'list':
        listOpen = command.open;
        break;
      case 'places':
        here = command.here;
        placeIcons = command.icons;
        writeStamps();
        view.dispatch({ effects: redraw.of(null) });
        break;
      case 'setStamps':
        setStamps(command.positions, command.place, command.remove);
        break;
      case 'tool':
        view.focus();
        runTool(command.tool);
        break;
      case 'insert': {
        if (doc.sliceString(command.from, command.from + 1) !== '@' || head <= command.from) break;
        listOpen = false;
        const insert = `${command.link} `;
        view.dispatch({
          changes: { from: command.from, to: head, insert },
          selection: { anchor: command.from + insert.length },
          scrollIntoView: true,
          userEvent: 'input',
        });
        view.focus();
        break;
      }
      case 'tagLine': {
        const line = doc.lineAt(Math.min(command.pos, doc.length));
        if (!BOX_PATTERN.test(line.text) || getBoxLink(line.text)) break;
        const insert = `${/\s$/.test(line.text) ? '' : ' '}${command.link}`;
        const inLine = head >= line.from && head <= line.to;
        view.dispatch({
          changes: { from: line.to, insert },
          selection: inLine ? { anchor: line.to + insert.length } : undefined,
          userEvent: 'input',
        });
        break;
      }
      case 'tick': {
        waiting = null;
        const line = doc.lineAt(Math.min(command.pos, doc.length));
        const link = getBoxLink(line.text);
        const from = line.from + (link?.at ?? 0);
        setBox(
          line.from,
          command.on,
          link?.type === 'behavior'
            ? {
                from,
                to: from + link.length,
                insert: formatJournalLink('behavior', link.id, link.label, command.logId, link.word),
              }
            : undefined,
        );
        // The tick added or removed a log, which Undo can't take back: forget the steps up to here
        if (link?.type === 'behavior' && (command.logId || link.logId)) {
          view.dispatch({ effects: undoHistory.reconfigure([]) });
          view.dispatch({ effects: undoHistory.reconfigure(history()) });
        }
        break;
      }
      case 'unlink': {
        const line = doc.lineAt(Math.min(command.pos, doc.length));
        const link = findJournalLinks(line.text).find(item => line.from + item.at === command.pos);
        if (!link) break;
        const to = command.pos + link.length;
        view.dispatch({ changes: { from: command.pos, to, insert: link.tag ? '' : command.label } });
        break;
      }
      case 'linkWord': {
        const { from, to, text, link } = command;
        if (doc.sliceString(from, to) !== text) break;
        const grown = link.length - (to - from);
        view.dispatch({
          changes: { from, to, insert: link },
          selection: { anchor: head >= to ? head + grown : from + link.length },
          userEvent: 'input',
        });
        view.focus();
        break;
      }
      case 'focus':
        view.focus();
        break;
      case 'blur':
        view.contentDOM.blur();
        break;
    }
  }

  // The keyboard opening makes the page shorter: keep the line being written in view
  const onResize = () => {
    if (view.hasFocus) view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head) });
  };
  window.addEventListener('resize', onResize);
  document.addEventListener('mousedown', onOutside, true);
  view.scrollDOM.addEventListener('scroll', closeBubble);

  send({ type: 'ready' });
  return {
    run,
    destroy: () => {
      writeStamps(true);
      sendChange();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mousedown', onOutside, true);
      closeBubble();
      view.destroy();
    },
  };
}
