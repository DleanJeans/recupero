import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDiscardGuard } from '../../hooks/use-discard-guard';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { useModEnter } from '../../hooks/use-mod-enter';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { useSideBySide } from '../../hooks/use-side-by-side';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useMapPanelStore } from '../../store/map-panel-store';
import { EMPTY_PERSON, usePeopleStore } from '../../store/people-store';
import {
  formFromTie,
  getImpliedTies,
  isImpliedOn,
  NEW_TIE,
  planTies,
  type SearchPerson,
  type TieChoices,
} from '../../utils/add-ties-utils';
import { Colors } from '../../utils/colors';
import { confirmDiscard } from '../../utils/discard-guard-utils';
import {
  findTie,
  findTies,
  ME_ID,
  RELATION_CHOICES,
  RELATION_LABELS,
  type RelationChoice,
  relationTo,
} from '../../utils/people-map-utils';
import { getSelfEmoji } from '../../utils/self-utils';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { Button } from '../button';
import { CheckboxRow } from '../checkbox-row';
import { FullScreenModal } from '../full-screen-modal';
import { Text } from '../text';
import { wideContentStyle } from '../wide-container';
import { AddTieDetails } from './add-tie-details';
import { AddTiesColumns } from './add-ties-columns';
import { AddTiesTree } from './add-ties-tree';
import { RelationRows } from './relation-rows';
import { TieChip } from './tie-chip';
import { TiePersonList } from './tie-person-list';
import { TiePersonSearch } from './tie-person-search';

/** Someone picked to be added: without an id they are new, and made on Save. */
interface Picked {
  key: string;
  id?: string;
  name: string;
  /** "Hà (Tuấn)", for someone whose name isn't enough. */
  label: string;
}

interface AddTiesScreenProps {
  /** Whose ties are being added (you when left out). */
  anchorId?: string;
  /** Beside the Map on web: one column with its own Back, and no tree, as the map is right there. */
  panel?: boolean;
  /** Someone clicked on that map: their ties are added next. */
  mapPick?: { id: string };
  /** After a Save, with whose ties they were and who was tied to them. */
  onSaved?: (ids: string[]) => void;
  onClose: () => void;
}

/** Add ties quickly: collect several names with the same relation, save them together, and carry on. */
export function AddTiesScreen({ anchorId: startId, panel, mapPick, onSaved, onClose }: AddTiesScreenProps) {
  const people = usePeopleStore(state => state.people);
  const ties = usePeopleStore(state => state.ties);
  const groups = usePeopleStore(state => state.groups);
  const myEmoji = usePeopleStore(state => getSelfEmoji(state.selfProfile[0]));
  const now = useMinuteTick();
  const labelOf = usePersonLabel();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const column = wideContentStyle(wide, NARROW_CONTENT_MAX, landscape);
  const columns = useSideBySide(COLUMNS_MIN_WIDTH) && !panel;
  const search = useRef<RNTextInput>(null);
  const [anchorId, setAnchorId] = useState(startId ?? ME_ID);
  const [choosingAnchor, setChoosingAnchor] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Picked[]>([]);
  const [relation, setRelation] = useState<RelationChoice>();
  const [choices, setChoices] = useState<TieChoices>({});
  const [impliedPicks, setImpliedPicks] = useState<Record<string, boolean>>({});
  const [groupId, setGroupId] = useState<string>();
  const [added, setAdded] = useState<{ id: string; relation: string }[]>([]);

  const me: SearchPerson = { id: ME_ID, name: 'You', emoji: myEmoji };
  const everyone: SearchPerson[] = [me, ...people.map(person => ({ ...person, label: labelOf(person) }))];
  const nameOf = (id: string) => {
    const person = everyone.find(one => one.id === id);
    return person?.label ?? person?.name ?? 'Someone';
  };
  const anchorName = nameOf(anchorId);
  const rawAnchorName = everyone.find(person => person.id === anchorId)?.name ?? '';
  const anchors = anchorName === 'You' ? 'your' : `${anchorName}'s`;
  const linkOf = (id: string) => {
    const labels = findTies(ties, anchorId, id).map(tie => RELATION_LABELS[relationTo(tie, anchorId)]);
    return labels.length ? labels.join(', ') : undefined;
  };

  const linked = picked.map(one => (one.id ? findTie(ties, anchorId, one.id) : undefined));
  const only = picked.length === 1 ? linked[0] : undefined;
  const anyLinked = linked.some(tie => tie != null);
  const withMe = anchorId === ME_ID || picked.some(one => one.id === ME_ID);
  const implied = relation
    ? getImpliedTies(anchorId, relation, ties, nameOf).filter(item =>
        picked.some(one =>
          item.pairs(one.id ?? one.key).some(pair => pair.aId !== pair.bId && !findTie(ties, pair.aId, pair.bId)),
        ),
      )
    : [];

  const clearQuery = () => setQuery('');
  const pick = (person: SearchPerson) => {
    setPicked(current => [...current, { key: person.id, id: person.id, name: person.name, label: nameOf(person.id) }]);
    clearQuery();
  };
  const addNew = (name: string) => {
    setPicked(current => [...current, { key: `new:${name}:${Date.now()}`, name, label: name }]);
    clearQuery();
  };
  const unpick = (key: string) => setPicked(current => current.filter(one => one.key !== key));

  const chooseAnchor = (id: string) => {
    setAnchorId(id);
    setChoosingAnchor(false);
    setPicked(current => current.filter(one => one.id !== id));
    setImpliedPicks({});
    clearQuery();
  };

  useEffect(() => {
    if (mapPick) chooseAnchor(mapPick.id);
  }, [mapPick]);

  // The modal can't be left without closing it; the panel can, so it asks about names that are only picked
  const unsaved = !!panel && picked.length > 0;
  useDiscardGuard(unsaved);
  useEffect(() => {
    useMapPanelStore.getState().setDirty('ties', unsaved);
    return () => useMapPanelStore.getState().setDirty('ties', false);
  }, [unsaved]);

  /** Saves the picked names, when there are some and a relation for them. */
  const commit = () => {
    if (!relation || !picked.length) return false;
    const store = usePeopleStore.getState();
    const otherIds: string[] = [];
    for (const one of picked) {
      const id = one.id ?? store.addPerson({ ...EMPTY_PERSON, name: one.name });
      if (!id) continue;
      otherIds.push(id);
      if (!one.id && groupId && groups.some(group => group.id === groupId)) store.toggleGroupMember(groupId, id);
    }
    const { adds, updates } = planTies({
      anchorId,
      otherIds,
      relation,
      choices,
      implied: implied.filter(item => isImpliedOn(item, impliedPicks, anyLinked)),
      ties: usePeopleStore.getState().ties,
      contacts: usePeopleStore.getState().contacts,
      now,
    });
    for (const draft of adds) store.addTie(draft);
    for (const { id, draft } of updates) store.updateTie(id, draft);
    setAdded(current => [
      ...otherIds.map(id => ({ id, relation: RELATION_LABELS[relation] })),
      ...current.filter(item => !otherIds.includes(item.id)),
    ]);
    // The relation and group stay picked for the next names
    setPicked([]);
    setChoices({});
    setImpliedPicks({});
    onSaved?.([anchorId, ...otherIds]);
    return true;
  };

  // Ready for the next names
  const save = () => {
    if (commit()) search.current?.focus();
  };

  useModEnter(() => {
    if (!choosingAnchor) save();
  }, columns || !!panel);

  const close = () => {
    if (picked.length) confirmDiscard(onClose);
    else onClose();
  };

  // Done keeps what is picked; only names with no relation yet are left to ask about
  const done = () => {
    if (commit()) onClose();
    else close();
  };

  const subject =
    picked.length === 0
      ? 'They are'
      : picked.length === 1
        ? `${picked[0].label} ${picked[0].id === ME_ID ? 'are' : 'is'}`
        : `${picked.length} people are each`;
  const otherName = picked.length === 1 ? picked[0].label : 'them';
  const candidates = choosingAnchor
    ? everyone
    : everyone.filter(person => person.id !== anchorId && !picked.some(one => one.id === person.id));
  const many = picked.length > 1;

  const toggleAnchorChoice = () => {
    setChoosingAnchor(!choosingAnchor);
    clearQuery();
  };
  const chooseRelation = (choice: RelationChoice) => {
    // The names are in: the keyboard goes so Save shows
    if (picked.length) Keyboard.dismiss();
    setRelation(choice);
    setImpliedPicks({});
  };

  const addedStrip = added.length ? (
    <View style={styles.added}>
      <Text style={styles.addedLabel}>{`ADDED ${added.length} · TAP TO ADD THEIR FAMILY`}</Text>
      <View style={styles.wrap}>
        {added.slice(0, MAX_ADDED).map(item => (
          <TieChip
            key={item.id}
            label={`✓ ${nameOf(item.id)}`}
            extra={item.relation}
            onPress={() => chooseAnchor(item.id)}
          />
        ))}
      </View>
    </View>
  ) : null;

  const pickedChips = picked.map(one => (
    <TieChip
      key={one.key}
      label={one.label}
      extra={one.id ? '✕' : 'new ✕'}
      on
      accessibilityLabel={`Remove ${one.label}`}
      onPress={() => unpick(one.key)}
    />
  ));

  const choiceFields = choosingAnchor ? null : (
    <>
      <Text style={styles.label}>{`${subject} ${anchors}…`.toUpperCase()}</Text>
      {columns ? (
        <RelationRows
          value={relation}
          onChange={chooseRelation}
        />
      ) : (
        <View style={styles.wrap}>
          {RELATION_CHOICES.map(choice => (
            <TieChip
              key={choice}
              label={RELATION_LABELS[choice]}
              on={choice === relation}
              onPress={() => chooseRelation(choice)}
            />
          ))}
        </View>
      )}
      {relation === 'aunt-uncle' && findTies(ties, ME_ID, anchorId).some(tie => relationTo(tie, ME_ID) === 'parent') ? (
        <Text style={styles.warn}>{`That is ${anchorName}’s aunt or uncle. For your own, pick Sibling here.`}</Text>
      ) : null}
      {implied.map(item => {
        const on = isImpliedOn(item, impliedPicks, anyLinked);
        return (
          <CheckboxRow
            key={item.id}
            label={item.label}
            checked={on}
            onToggle={() => setImpliedPicks(current => ({ ...current, [item.id]: !on }))}
          />
        );
      })}
      <AddTieDetails
        choices={choices}
        onChange={patch => setChoices(current => ({ ...current, ...patch }))}
        base={only ? formFromTie(only, anchorId) : NEW_TIE}
        withMe={withMe}
        from={anchorName}
        to={otherName}
        unfolded={columns}
      />
      {groups.length ? (
        <>
          <Text style={styles.label}>NEW PEOPLE JOIN</Text>
          <View style={styles.wrap}>
            <TieChip
              label="No group"
              on={!groups.some(group => group.id === groupId)}
              onPress={() => setGroupId(undefined)}
            />
            {groups.map(group => (
              <TieChip
                key={group.id}
                label={group.name}
                on={group.id === groupId}
                onPress={() => setGroupId(group.id)}
              />
            ))}
          </View>
        </>
      ) : null}
    </>
  );

  const saveButton = (
    <Button
      variant="primary"
      disabled={!relation || !picked.length || choosingAnchor}
      onPress={save}
    >
      {many ? `Save ${picked.length} ties` : 'Save tie'}
    </Button>
  );

  // Landscape and the panel have the room to keep Done beside Save; portrait keeps it in the top bar
  const doneInFooter = landscape || !!panel;
  const topDone = doneInFooter ? undefined : (
    <Button
      variant="icon"
      onPress={done}
      style={styles.done}
    >
      Done
    </Button>
  );
  const footerButtons = doneInFooter ? (
    <View style={styles.footerRow}>
      <Button
        variant="secondary"
        onPress={done}
      >
        Done
      </Button>
      <View style={styles.flex}>{saveButton}</View>
    </View>
  ) : (
    saveButton
  );

  if (columns) {
    const pickedIds = new Set(picked.map(one => one.id).filter(id => id != null));
    // You and the newest names, one click from adding their family
    const anchorChips = [...new Set([ME_ID, ...added.slice(0, MAX_ANCHOR_CHIPS).map(item => item.id), anchorId])];
    return (
      <FullScreenModal
        headerContent={
          <View style={styles.header}>
            <Text style={styles.title}>Add ties</Text>
            <Text style={styles.label}>TIES OF</Text>
            {anchorChips.map(id => (
              <TieChip
                key={id}
                label={nameOf(id)}
                on={id === anchorId && !choosingAnchor}
                onPress={() => chooseAnchor(id)}
              />
            ))}
            <TieChip
              label="Someone else ▾"
              on={choosingAnchor}
              onPress={toggleAnchorChoice}
            />
          </View>
        }
        onClose={close}
      >
        <AddTiesColumns
          people={
            <TiePersonList
              key={choosingAnchor ? 'anchor' : 'people'}
              ref={search}
              query={query}
              onQueryChange={setQuery}
              candidates={choosingAnchor ? everyone : everyone.filter(person => person.id !== anchorId)}
              pickedIds={pickedIds}
              takenNames={[rawAnchorName, ...picked.map(one => one.name)]}
              linkOf={choosingAnchor ? () => undefined : linkOf}
              placeholder={choosingAnchor ? 'Whose ties?' : 'Search or type a new name'}
              onPick={person => {
                if (choosingAnchor) chooseAnchor(person.id);
                else if (pickedIds.has(person.id)) unpick(person.id);
                else pick(person);
                search.current?.focus();
              }}
              onAddNew={choosingAnchor ? undefined : addNew}
            />
          }
          form={
            <>
              {addedStrip}
              {choosingAnchor ? null : (
                <View style={styles.pickedBox}>
                  {picked.length ? (
                    pickedChips
                  ) : (
                    <Text style={styles.empty}>Pick people from the list. Several at once is fine.</Text>
                  )}
                </View>
              )}
              {choiceFields}
            </>
          }
          footer={
            <>
              {footerButtons}
              <Text style={styles.keys}>{keysHint()}</Text>
            </>
          }
          tree={
            <AddTiesTree
              anchorId={anchorId}
              onPressPerson={chooseAnchor}
            />
          }
        />
      </FullScreenModal>
    );
  }

  const body = (
    <>
      <KeyboardAwareScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, column]}
        keyboardShouldPersistTaps="handled"
      >
        {addedStrip}

        <View style={styles.anchor}>
          <Text style={styles.label}>TIES OF</Text>
          <TieChip
            label={`${anchorName} ▾`}
            on={choosingAnchor}
            accessibilityLabel={`Ties of ${anchorName}, change`}
            onPress={toggleAnchorChoice}
          />
        </View>

        {!choosingAnchor && picked.length ? <View style={styles.wrap}>{pickedChips}</View> : null}

        <TiePersonSearch
          key={choosingAnchor ? 'anchor' : 'people'}
          ref={search}
          query={query}
          onQueryChange={setQuery}
          candidates={candidates}
          takenNames={[rawAnchorName, ...picked.map(one => one.name)]}
          linkOf={choosingAnchor ? () => undefined : linkOf}
          placeholder={choosingAnchor ? 'Whose ties?' : 'Search or type a new name'}
          onPick={choosingAnchor ? person => chooseAnchor(person.id) : pick}
          onAddNew={choosingAnchor ? undefined : addNew}
        />

        {choiceFields}
      </KeyboardAwareScrollView>
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
          <View style={[styles.footerColumn, column]}>
            {footerButtons}
            {panel ? <Text style={styles.keys}>{keysHint()}</Text> : null}
          </View>
        </View>
      </KeyboardStickyView>
    </>
  );

  if (panel) {
    return (
      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <Button
            variant="icon"
            onPress={close}
            accessibilityLabel="Back"
          >
            <Ionicons
              name="chevron-back"
              size={28}
              color={Colors.text.primary}
            />
          </Button>
          <Text style={styles.title}>Add ties</Text>
        </View>
        {body}
      </View>
    );
  }

  return (
    <FullScreenModal
      title="Add ties"
      onClose={close}
      rightContent={topDone}
    >
      {body}
    </FullScreenModal>
  );
}

/** The narrowest web window that fits the people list, the form and the tree side by side. */
const COLUMNS_MIN_WIDTH = 1100;
const MAX_ANCHOR_CHIPS = 4;
const modKey = () => (/Mac/.test(globalThis.navigator?.userAgent ?? '') ? '⌘' : 'Ctrl');
const keysHint = () => `Enter adds a name · ${modKey()} Enter saves`;

/** The newest names kept under "Added". */
const MAX_ADDED = 12;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  panel: { flex: 1, backgroundColor: Colors.bg.primary },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 8 },
  footerColumn: { gap: 6 },
  done: { paddingHorizontal: 8 },
  footerRow: { flexDirection: 'row', gap: 8 },
  header: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, overflow: 'hidden' },
  title: { color: Colors.text.primary, fontSize: 20, fontWeight: '700', marginRight: 12 },
  pickedBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    minHeight: 52,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border.dim,
    borderRadius: 12,
    padding: 9,
  },
  empty: { color: Colors.text.muted, fontSize: 13, paddingLeft: 4 },
  warn: { color: Colors.cue.location, fontSize: 13, lineHeight: 19 },
  keys: { color: Colors.text.muted, fontSize: 12, textAlign: 'center' },
  content: { gap: 11, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24 },
  added: { gap: 7, backgroundColor: '#1f2e24', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  addedLabel: { color: Colors.type.desirable, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  anchor: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: Colors.bg.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
});
