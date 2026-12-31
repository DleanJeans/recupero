import React, { useRef, useState } from 'react';
import { Keyboard, type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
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
import { TieChip } from './tie-chip';
import { TiePersonSearch } from './tie-person-search';

/** Someone picked to be added: without an id they are new, and made on Save. */
interface Picked {
  key: string;
  id?: string;
  name: string;
}

interface AddTiesScreenProps {
  /** Whose ties are being added (you when left out). */
  anchorId?: string;
  onClose: () => void;
}

/** Add ties quickly: collect several names with the same relation, save them together, and carry on. */
export function AddTiesScreen({ anchorId: startId, onClose }: AddTiesScreenProps) {
  const people = usePeopleStore(state => state.people);
  const ties = usePeopleStore(state => state.ties);
  const groups = usePeopleStore(state => state.groups);
  const myEmoji = usePeopleStore(state => getSelfEmoji(state.selfProfile[0]));
  const now = useMinuteTick();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const column = wideContentStyle(wide, NARROW_CONTENT_MAX, landscape);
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
  const everyone: SearchPerson[] = [me, ...people];
  const nameOf = (id: string) => everyone.find(person => person.id === id)?.name ?? 'Someone';
  const anchorName = nameOf(anchorId);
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
    setPicked(current => [...current, { key: person.id, id: person.id, name: person.name }]);
    clearQuery();
  };
  const addNew = (name: string) => {
    setPicked(current => [...current, { key: `new:${name}`, name }]);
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

  const save = () => {
    if (!relation || !picked.length) return;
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
    search.current?.focus();
  };

  const close = () => {
    if (picked.length) confirmDiscard(onClose);
    else onClose();
  };

  const subject =
    picked.length === 0
      ? 'They are'
      : picked.length === 1
        ? `${picked[0].name} ${picked[0].id === ME_ID ? 'are' : 'is'}`
        : `${picked.length} people are each`;
  const otherName = picked.length === 1 ? picked[0].name : 'them';
  const candidates = choosingAnchor
    ? everyone
    : everyone.filter(person => person.id !== anchorId && !picked.some(one => one.id === person.id));
  const many = picked.length > 1;

  return (
    <FullScreenModal
      title="Add ties"
      onClose={close}
      rightContent={
        <Button
          variant="icon"
          onPress={close}
          style={styles.done}
        >
          Done
        </Button>
      }
    >
      <KeyboardAwareScrollView
        style={styles.flex}
        contentContainerStyle={[styles.content, column]}
        keyboardShouldPersistTaps="handled"
      >
        {added.length ? (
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
        ) : null}

        <View style={styles.anchor}>
          <Text style={styles.label}>TIES OF</Text>
          <TieChip
            label={`${anchorName} ▾`}
            on={choosingAnchor}
            accessibilityLabel={`Ties of ${anchorName}, change`}
            onPress={() => {
              setChoosingAnchor(!choosingAnchor);
              clearQuery();
            }}
          />
        </View>

        {!choosingAnchor && picked.length ? (
          <View style={styles.wrap}>
            {picked.map(one => (
              <TieChip
                key={one.key}
                label={one.name}
                extra={one.id ? '✕' : 'new ✕'}
                on
                accessibilityLabel={`Remove ${one.name}`}
                onPress={() => unpick(one.key)}
              />
            ))}
          </View>
        ) : null}

        <TiePersonSearch
          key={choosingAnchor ? 'anchor' : 'people'}
          ref={search}
          query={query}
          onQueryChange={setQuery}
          candidates={candidates}
          takenNames={[anchorName, ...picked.map(one => one.name)]}
          linkOf={choosingAnchor ? () => undefined : linkOf}
          placeholder={choosingAnchor ? 'Whose ties?' : 'Search or type a new name'}
          onPick={choosingAnchor ? person => chooseAnchor(person.id) : pick}
          onAddNew={choosingAnchor ? undefined : addNew}
        />

        {choosingAnchor ? null : (
          <>
            <Text style={styles.label}>{`${subject} ${anchors}…`.toUpperCase()}</Text>
            <View style={styles.wrap}>
              {RELATION_CHOICES.map(choice => (
                <TieChip
                  key={choice}
                  label={RELATION_LABELS[choice]}
                  on={choice === relation}
                  onPress={() => {
                    // The names are in: the keyboard goes so Save shows
                    if (picked.length) Keyboard.dismiss();
                    setRelation(choice);
                    setImpliedPicks({});
                  }}
                />
              ))}
            </View>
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
        )}
      </KeyboardAwareScrollView>
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
          <View style={column}>
            <Button
              variant="primary"
              disabled={!relation || !picked.length || choosingAnchor}
              onPress={save}
            >
              {many ? `Save ${picked.length} ties` : 'Save tie'}
            </Button>
          </View>
        </View>
      </KeyboardStickyView>
    </FullScreenModal>
  );
}

/** The newest names kept under "Added". */
const MAX_ADDED = 12;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  done: { paddingHorizontal: 8 },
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
