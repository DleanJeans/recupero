import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../../components/back-button';
import { JournalEditor } from '../../components/journal/journal-editor';
import type { JournalEditorHandle } from '../../components/journal/journal-editor.types';
import { SafeAreaView } from '../../components/safe-area-view';
import { ScreenSettingsButton } from '../../components/screen-settings/screen-settings-button';
import { ScreenTitle } from '../../components/screen-title';
import { SidebarMenuButton } from '../../components/sidebar/sidebar-menu-button';
import { Text } from '../../components/text';
import { WideContainer } from '../../components/wide-container';
import { useJournal } from '../../hooks/use-journal';
import type { JournalScreenEvent } from '../../hooks/use-journal-editor-bridge';
import { useJournalLog } from '../../hooks/use-journal-log';
import { useJournalPlaces } from '../../hooks/use-journal-places';
import { useJournalRefs } from '../../hooks/use-journal-refs';
import { useJournalResume } from '../../hooks/use-journal-resume';
import { useKeyboardVisible } from '../../hooks/use-keyboard-visible';
import { useLinkTargets } from '../../hooks/use-link-targets';
import type { AtQuery, LinkPart, OpenBoxLine, WordRange } from '../../journal-editor/messages';
import { useBehaviorStore } from '../../store/behavior-store';
import { EMPTY_PERSON, usePeopleStore } from '../../store/people-store';
import { useSettingsStore } from '../../store/settings-store';
import type { JournalLinkType } from '../../types/journal';
import type { RootStackParamList } from '../../types/navigation';
import { buildQuickLogMetadata } from '../../utils/checklist-utils';
import { Colors } from '../../utils/colors';
import { addDaysToDateString, timestampForDateTime, toDateString } from '../../utils/date-utils';
import {
  buildJournalRef,
  canCreateFromQuery,
  findOpenTaskForLine,
  getJournalPickerItems,
  getJournalWordItems,
  getPagePeople,
  JOURNAL_TYPE_LABELS,
  type JournalPickerItem,
} from '../../utils/journal-ref-utils';
import { formatJournalLink, journalRefKey, TASK_TAG } from '../../utils/journal-text-utils';
import { getJournalDays } from '../../utils/journal-utils';
import { prepareTimedTaskFinish } from '../../utils/task-finish-utils';
import { DateNavigationRow } from '../components/date-navigation-row';
import { JournalLineBar } from './components/journal-line-bar';
import { JournalLinkList } from './components/journal-link-list';
import { JournalLinkSheet, type JournalSheetAction } from './components/journal-link-sheet';
import { JournalProgress } from './components/journal-progress';
import { JournalStampSheet, type TappedStamp } from './components/journal-stamp-sheet';
import { JournalToolbar } from './components/journal-toolbar';
import { JournalWeekStrip } from './components/journal-week-strip';
import { JournalWordBar } from './components/journal-word-bar';
import { JournalWordList } from './components/journal-word-list';
import { JournalWordSheet } from './components/journal-word-sheet';

const NOTICE_MS = 2800;
const PAGE_MAX_WIDTH = 720;
const WEEK_DAYS = 7;

/** One blank page a day: write in Markdown, tick boxes, and link or make tasks, behaviors and people on the way. */
export function JournalScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Journal'>>();
  const insets = useSafeAreaInsets();
  const keyboardUp = useKeyboardVisible();
  const editor = useRef<JournalEditorHandle>(null);
  const [pickedDate, setPickedDate] = useState(params?.date);
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const [openedOn, setOpenedOn] = useState(() => toDateString(new Date(), dayCutoffHour));
  useJournalResume(openedOn, pickedDate, day => {
    setOpenedOn(day);
    setPickedDate(undefined);
  });
  // Without a picked day it stays on the day it was opened, also when writing past the day cutoff
  const date = pickedDate ?? openedOn;
  const { pages, page, words, goal, streak, today, hidden } = useJournal(date);
  const isToday = date === today;
  // This week while a day in it is open, else the week up to that day
  const weekEnd = date > addDaysToDateString(today, -WEEK_DAYS) ? today : date;
  const week = useMemo(() => getJournalDays(pages, weekEnd, WEEK_DAYS), [pages, weekEnd]);
  const targets = useLinkTargets();
  const refs = useJournalRefs(page?.text ?? '', today);
  const saveLogNow = useJournalLog(date);

  const [focused, setFocused] = useState(false);
  const [boxLine, setBoxLine] = useState<OpenBoxLine | null>(null);
  const [at, setAt] = useState<AtQuery | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [openLink, setOpenLink] = useState<{ pos: number; link: LinkPart }>();
  const [notice, setNotice] = useState<string>();
  const [openStamp, setOpenStamp] = useState<TappedStamp>();
  /** A "him" or "her" just typed, and selected words the Link button was pressed on. */
  const [pronoun, setPronoun] = useState<WordRange>();
  const [picked, setPicked] = useState<{ word: WordRange; range?: string }>();
  const [searchWord, setSearchWord] = useState<WordRange>();
  const selected = useRef<string>(undefined);
  const places = useJournalPlaces(focused);

  // Opened again with another day, e.g. from a person's mentions
  useEffect(() => setPickedDate(params?.date), [params]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // ── The "@" list ──
  const linkOptions = useMemo(() => ({ today, hidePrivate: hidden }), [today, hidden]);
  const items = useMemo(
    () => (at ? getJournalPickerItems(at.query, targets, linkOptions) : []),
    [at, targets, linkOptions],
  );
  const createName = at && canCreateFromQuery(at.query, items) ? at.query.trim() : undefined;
  const listOpen = at != null && (items.length > 0 || createName != null);
  useEffect(() => editor.current?.run({ type: 'list', open: listOpen && items.length > 0 }), [listOpen, items.length]);

  /** Lets the editor draw an item's name before the page with its link is saved. */
  const showRef = (type: JournalLinkType, id: string) => {
    const { tasks, behaviors } = useBehaviorStore.getState();
    const { people } = usePeopleStore.getState();
    const ref = buildJournalRef(type, id, { tasks, behaviors, people }, linkOptions);
    editor.current?.run({ type: 'refs', refs: { ...refs, [journalRefKey(type, id)]: ref } });
  };

  const insertLink = (type: JournalLinkType, id: string, label: string) => {
    if (!at) return;
    showRef(type, id);
    editor.current?.run({ type: 'insert', from: at.from, link: formatJournalLink(type, id, label) });
    setAt(null);
  };
  const pickItem = (item: JournalPickerItem | undefined) => {
    if (item) insertLink(item.type, item.id, item.label);
  };

  const addTask = (title: string) =>
    useBehaviorStore.getState().addTask({ title, scheduledDate: today, stars: 1, source: 'oneOff' });

  const createItem = (type: JournalLinkType, name: string) => {
    const id =
      type === 'task'
        ? addTask(name)
        : type === 'behavior'
          ? useBehaviorStore.getState().addBehavior(name, 'neutral')
          : usePeopleStore.getState().addPerson({ ...EMPTY_PERSON, name });
    if (!id) return;
    insertLink(type, id, name);
    setNotice(type === 'task' ? `"${name}" is on your Tasks for today` : `New ${type}: ${name}`);
  };

  // ── Linked words ──
  const pagePeople = useMemo(
    () => (pronoun ? getPagePeople(page?.text ?? '', targets.people) : []),
    [pronoun, page?.text, targets.people],
  );
  const wordItems = useMemo(
    () => (picked ? getJournalWordItems(picked.word.text, '', page?.text ?? '', targets, linkOptions) : []),
    [picked, page?.text, targets, linkOptions],
  );
  const linkWord = (word: WordRange, type: JournalLinkType, id: string) => {
    showRef(type, id);
    const link = formatJournalLink(type, id, word.text, undefined, true);
    editor.current?.run({ type: 'linkWord', ...word, link });
    setPronoun(undefined);
    setPicked(undefined);
    setSearchWord(undefined);
  };
  const searchFor = (word: WordRange) => {
    editor.current?.run({ type: 'blur' });
    setSearchWord(word);
  };

  // ── Checkboxes ──
  const boxMatch = useMemo(
    () => (boxLine && !listOpen ? findOpenTaskForLine(boxLine.text, targets.tasks ?? []) : undefined),
    [boxLine, listOpen, targets.tasks],
  );

  const tieBoxToTask = (taskId: string) => {
    if (!boxLine) return;
    showRef('task', taskId);
    editor.current?.run({ type: 'tagLine', pos: boxLine.pos, link: formatJournalLink('task', taskId, TASK_TAG) });
    setBoxLine(null);
  };

  const tickTask = (taskId: string, on: boolean) => {
    const { tasks, toggleTaskCompletion } = useBehaviorStore.getState();
    const task = tasks.find(item => item.id === taskId);
    const doneOn = task?.completedDates.at(-1);
    if (!task || on === (doneOn != null)) return;
    if (on && prepareTimedTaskFinish(taskId, today)) {
      navigation.navigate('Timer');
      return;
    }
    toggleTaskCompletion(taskId, doneOn ?? today);
    setNotice(on ? `"${task.title}" is done on Tasks too` : `"${task.title}" is open again`);
  };

  /** Now, or this time of day on a past page. */
  const logTime = () => {
    const now = new Date();
    return isToday ? now.getTime() : timestampForDateTime(date, now.getHours(), now.getMinutes(), dayCutoffHour);
  };
  const logBehavior = (behaviorId: string): string | undefined => {
    const { behaviors, categories, logBehavior: log } = useBehaviorStore.getState();
    const behavior = behaviors.find(item => item.id === behaviorId);
    return behavior && log(behaviorId, logTime(), buildQuickLogMetadata(behavior, categories));
  };

  const tickBehavior = (pos: number, link: LinkPart, on: boolean) => {
    const name = refs[journalRefKey('behavior', link.id)]?.label ?? link.label;
    if (on) {
      const logId = logBehavior(link.id);
      editor.current?.run({ type: 'tick', pos, on, logId });
      if (logId) setNotice(`Logged ${name}. Untick to remove the log`);
      return;
    }
    if (link.logId) useBehaviorStore.getState().removeLog(link.id, link.logId);
    editor.current?.run({ type: 'tick', pos, on });
    if (link.logId) setNotice(`Removed the ${name} log`);
  };

  const onEvent = (event: JournalScreenEvent) => {
    switch (event.type) {
      case 'focus':
        setFocused(event.focused);
        if (!event.focused) saveLogNow();
        break;
      case 'caret':
        if (event.at?.query !== at?.query) setSelectedIndex(0);
        setBoxLine(event.line);
        setAt(event.at);
        setPronoun(event.word);
        selected.current = event.range?.join();
        // Typing or moving on drops the words the list was for
        if (picked && picked.range !== selected.current) setPicked(undefined);
        break;
      case 'linkWord':
        setPicked({ word: event.word, range: selected.current });
        break;
      case 'go':
        editor.current?.run({ type: 'blur' });
        if (event.link.type === 'task') navigation.navigate('Tasks');
        else if (event.link.type === 'person') navigation.navigate('Person', { personId: event.link.id });
        else navigation.navigate('BehaviorLog', { behaviorId: event.link.id });
        break;
      case 'listKey':
        if (event.key === 'enter') pickItem(items[selectedIndex]);
        else if (event.key === 'escape') setAt(null);
        else setSelectedIndex(index => (index + (event.key === 'down' ? 1 : -1) + items.length) % items.length);
        break;
      case 'toggle':
        if (event.link.type === 'task') tickTask(event.link.id, event.on);
        else tickBehavior(event.pos, event.link, event.on);
        break;
      case 'open':
        editor.current?.run({ type: 'blur' });
        setOpenLink({ pos: event.pos, link: event.link });
        break;
      case 'stamp':
        editor.current?.run({ type: 'blur' });
        setOpenStamp({ positions: event.positions, label: event.label, heading: event.heading });
        break;
    }
  };
  // The editor keeps one listener, so it always reaches this render's handler
  const latestOnEvent = useRef(onEvent);
  latestOnEvent.current = onEvent;
  const handleEvent = useCallback((event: JournalScreenEvent) => latestOnEvent.current(event), []);

  // ── A tapped name ──
  const getSheet = (): { title: string; hint: string; actions: JournalSheetAction[] } | undefined => {
    if (!openLink) return undefined;
    const { pos, link } = openLink;
    const ref = refs[journalRefKey(link.type, link.id)];
    const unlink: JournalSheetAction = {
      label: 'Unlink',
      onPress: () =>
        editor.current?.run({ type: 'unlink', pos, label: ref?.gone ? link.label : (ref?.label ?? link.label) }),
    };
    if (!ref || ref.gone) {
      return {
        title: link.tag ? 'Deleted task' : link.label,
        hint: `This ${link.type} was deleted`,
        actions: [unlink],
      };
    }
    const title = `${ref.icon} ${ref.label}`;
    if (link.type === 'task') {
      return {
        title,
        hint: `Task · ${ref.done ? 'done' : ref.note}`,
        actions: [
          { label: 'Open Tasks', primary: true, onPress: () => navigation.navigate('Tasks') },
          { label: ref.done ? 'Mark as open' : 'Mark as done', onPress: () => tickTask(link.id, !ref.done) },
          unlink,
        ],
      };
    }
    if (link.type === 'person') {
      return {
        title,
        hint: JOURNAL_TYPE_LABELS.person,
        actions: [
          { label: 'Open', primary: true, onPress: () => navigation.navigate('Person', { personId: link.id }) },
          unlink,
        ],
      };
    }
    return {
      title,
      hint: JOURNAL_TYPE_LABELS.behavior,
      actions: [
        { label: 'Open', primary: true, onPress: () => navigation.navigate('BehaviorLog', { behaviorId: link.id }) },
        {
          label: isToday ? 'Log it now' : 'Log it on this day',
          onPress: () => {
            if (logBehavior(link.id)) setNotice(`Logged ${ref.label}`);
          },
        },
        unlink,
      ],
    };
  };
  const sheet = getSheet();

  if (hidden) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <BackButton />
          <ScreenTitle style={styles.flex}>Journal</ScreenTitle>
          <SidebarMenuButton spot="end" />
        </View>
        <Text style={styles.hiddenText}>
          The journal is hidden while Hide private behaviors is on. Turn it off in Settings to see your pages.
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={styles.flex}
      >
        <WideContainer
          maxWidth={PAGE_MAX_WIDTH}
          style={styles.flex}
        >
          <View style={styles.header}>
            <BackButton />
            <View style={styles.flex}>
              <DateNavigationRow
                selectedDate={date}
                maxDate={today}
                nextDisabled={date >= today}
                onSelect={setPickedDate}
                onPrevious={() => setPickedDate(addDaysToDateString(date, -1))}
                onNext={() => setPickedDate(addDaysToDateString(date, 1))}
              />
            </View>
            <ScreenSettingsButton id="journal" />
            <SidebarMenuButton spot="end" />
          </View>
          <JournalProgress
            words={words}
            goal={goal}
            streak={streak}
            writingMs={page?.writingMs ?? 0}
            isToday={isToday}
          />
          {!keyboardUp && (
            <JournalWeekStrip
              days={week}
              goal={goal}
              selected={date}
              onSelect={setPickedDate}
            />
          )}
          <JournalEditor
            ref={editor}
            date={date}
            refs={refs}
            places={places}
            onEvent={handleEvent}
          />
          {notice ? (
            <Text
              style={styles.notice}
              numberOfLines={2}
            >
              {notice}
            </Text>
          ) : null}
          {picked ? (
            <JournalWordList
              word={picked.word.text}
              items={wordItems}
              onPick={item => linkWord(picked.word, item.type, item.id)}
              onSearch={() => searchFor(picked.word)}
              onClose={() => setPicked(undefined)}
            />
          ) : listOpen ? (
            <JournalLinkList
              items={items}
              selectedIndex={selectedIndex}
              createName={createName}
              onPick={pickItem}
              onCreate={createItem}
            />
          ) : pronoun && pagePeople.length > 0 ? (
            <JournalWordBar
              word={pronoun.text}
              people={pagePeople}
              onPick={person => linkWord(pronoun, 'person', person.id)}
              onOther={() => searchFor(pronoun)}
            />
          ) : boxLine ? (
            <JournalLineBar
              match={boxMatch}
              onLink={task => {
                tieBoxToTask(task.id);
                setNotice(`Linked to your task "${task.title}"`);
              }}
              onCreate={() => {
                tieBoxToTask(addTask(boxLine.text));
                setNotice(`"${boxLine.text}" is on your Tasks for today`);
              }}
            />
          ) : null}
          <JournalToolbar
            canHideKeyboard={Platform.OS !== 'web' && focused}
            onTool={tool => editor.current?.run({ type: 'tool', tool })}
            onHideKeyboard={() => editor.current?.run({ type: 'blur' })}
          />
          <View style={{ height: keyboardUp ? 0 : insets.bottom, backgroundColor: Colors.bg.card }} />
        </WideContainer>
      </KeyboardAvoidingView>

      {sheet ? (
        <JournalLinkSheet
          {...sheet}
          onClose={() => setOpenLink(undefined)}
        />
      ) : null}
      {searchWord ? (
        <JournalWordSheet
          word={searchWord.text}
          text={page?.text ?? ''}
          options={linkOptions}
          onPick={item => linkWord(searchWord, item.type, item.id)}
          onClose={() => setSearchWord(undefined)}
        />
      ) : null}
      {openStamp ? (
        <JournalStampSheet
          stamp={openStamp}
          places={places}
          onChoose={() => setOpenStamp({ ...openStamp, choosing: true })}
          onSet={(positions, place, remove) => editor.current?.run({ type: 'setStamps', positions, place, remove })}
          onClose={() => setOpenStamp(undefined)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  flex: { flex: 1, minWidth: 0 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 4, paddingBottom: 6 },
  hiddenText: { color: Colors.text.muted, fontSize: 14, lineHeight: 20, padding: 20 },
  notice: {
    color: Colors.text.secondary,
    fontSize: 13,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.bg.input,
  },
});
