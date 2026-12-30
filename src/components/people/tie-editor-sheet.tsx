import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { type TieDraft, usePeopleStore } from '../../store/people-store';
import type { PersonTie, TieKind } from '../../types/person';
import { Colors } from '../../utils/colors';
import {
  countRecentTalks,
  FEELING_COLORS,
  FEELING_LABELS,
  FEELINGS,
  findTie,
  getTalkStrength,
  ME_ID,
  STRENGTH_LABELS,
  STRENGTHS,
  TIE_KIND_LABELS,
  TIE_KINDS,
} from '../../utils/people-map-utils';
import { Button } from '../button';
import { CheckboxRow } from '../checkbox-row';
import { SheetDialog } from '../sheet-dialog';
import { Text } from '../text';

/** "Child" saves as a parent tie the other way round. */
type KindChoice = TieKind | 'child';
const KIND_CHOICES: KindChoice[] = ['parent', 'child', ...TIE_KINDS.filter(kind => kind !== 'parent')];
const KIND_CHOICE_LABELS: Record<KindChoice, string> = { ...TIE_KIND_LABELS, child: 'Child' };

interface Draft {
  aId: string;
  bId: string;
  kind: KindChoice;
  feeling: number;
  feelingBack?: number;
  strength: number;
  strengthByHand: boolean;
}

function toDraft(tie: PersonTie): Draft {
  return {
    aId: tie.aId,
    bId: tie.bId,
    kind: tie.kind,
    feeling: tie.feeling,
    feelingBack: tie.feelingBack,
    strength: tie.strength,
    strengthByHand: !!tie.strengthByHand,
  };
}

interface ChipProps {
  label: string;
  on: boolean;
  onPress: () => void;
}

function Chip({ label, on, onPress }: ChipProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, on && styles.chipOn]}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
    >
      <Text
        style={[styles.chipText, on && styles.chipTextOn]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

interface FeelingRowProps {
  value: number;
  onChange: (feeling: number) => void;
}

function FeelingRow({ value, onChange }: FeelingRowProps) {
  return (
    <View style={styles.feelings}>
      {FEELINGS.map(feeling => {
        const on = feeling === value;
        return (
          <Pressable
            key={feeling}
            onPress={() => onChange(feeling)}
            style={[styles.feeling, on && styles.feelingOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <View style={[styles.feelingBar, { backgroundColor: FEELING_COLORS[feeling] }]} />
            <Text
              style={[styles.feelingText, on && styles.chipTextOn]}
              numberOfLines={1}
            >
              {FEELING_LABELS[feeling]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

interface TieEditorSheetProps {
  /** The tie to change. Without it a new tie is made. */
  tieId?: string;
  /** A new tie starts from this person (you when left out)... */
  aId?: string;
  /** ...and is with this person, when already known. */
  bId?: string;
  onClose: () => void;
}

/** Set how two people are linked, how they get along (each way, if it differs) and how strong the tie is. */
export function TieEditorSheet({ tieId, aId, bId, onClose }: TieEditorSheetProps) {
  const ties = usePeopleStore(state => state.ties);
  const people = usePeopleStore(state => state.people);
  const contacts = usePeopleStore(state => state.contacts);
  const addTie = usePeopleStore(state => state.addTie);
  const updateTie = usePeopleStore(state => state.updateTie);
  const removeTie = usePeopleStore(state => state.removeTie);
  const now = useMinuteTick();
  const [editingId, setEditingId] = useState(tieId);
  const [draft, setDraft] = useState<Draft>(() => {
    const tie = ties.find(item => item.id === tieId);
    if (tie) return toDraft(tie);
    const from = aId ?? ME_ID;
    const existing = bId ? findTie(ties, from, bId) : undefined;
    if (existing) return toDraft(existing);
    return { aId: from, bId: bId ?? '', kind: 'friend', feeling: 1, strength: 2, strengthByHand: false };
  });
  const [confirmRemove, setConfirmRemove] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft(current => ({ ...current, ...patch }));
  const nameOf = (id: string) => (id === ME_ID ? 'You' : (people.find(person => person.id === id)?.name ?? 'Someone'));

  const pickOther = (otherId: string) => {
    const existing = findTie(ties, draft.aId, otherId);
    if (existing) {
      setEditingId(existing.id);
      setDraft(toDraft(existing));
    } else {
      setEditingId(undefined);
      set({ bId: otherId });
    }
  };

  const withMe = draft.aId === ME_ID || draft.bId === ME_ID;
  const otherOfMe = draft.aId === ME_ID ? draft.bId : draft.aId;
  const talks = withMe && draft.bId ? countRecentTalks(otherOfMe, contacts, now) : 0;
  const followsTalks = withMe && !draft.strengthByHand;
  const split = draft.feelingBack != null;
  const a = nameOf(draft.aId);
  const b = draft.bId ? nameOf(draft.bId) : '';
  const kindLabel = draft.bId
    ? `${draft.aId === ME_ID ? 'You are' : `${a} is`} ${draft.bId === ME_ID ? 'your' : `${b}'s`}`
    : 'Pick who first';

  const talkStrength = STRENGTH_LABELS[getTalkStrength(talks)].toLowerCase();
  const talkCount = `${talks} ${talks === 1 ? 'talk' : 'talks'}`;
  const talksHint = `Follows how often you talk: ${talkCount} in the last 90 days, so ${talkStrength}.`;

  const save = () => {
    if (!draft.bId) return;
    const child = draft.kind === 'child';
    const tie: TieDraft = {
      aId: child ? draft.bId : draft.aId,
      bId: child ? draft.aId : draft.bId,
      kind: child ? 'parent' : (draft.kind as TieKind),
      feeling: child && split ? (draft.feelingBack as number) : draft.feeling,
      feelingBack: split ? (child ? draft.feeling : draft.feelingBack) : undefined,
      strength: followsTalks ? getTalkStrength(talks) : draft.strength,
      strengthByHand: withMe ? draft.strengthByHand : undefined,
    };
    if (editingId) updateTie(editingId, tie);
    else addTie(tie);
    onClose();
  };

  const remove = () => {
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    if (editingId) removeTie(editingId);
    onClose();
  };

  const others = [
    ...(draft.aId === ME_ID ? [] : [{ id: ME_ID, name: 'You' }]),
    ...people.filter(person => person.id !== draft.aId).map(person => ({ id: person.id, name: person.name })),
  ];

  return (
    <SheetDialog
      title={draft.bId ? `${a} and ${b}` : `${a} and…`}
      onClose={onClose}
    >
      {editingId ? null : (
        <>
          <Text style={styles.label}>WITH</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}
          >
            {others.map(other => (
              <Chip
                key={other.id}
                label={other.name}
                on={other.id === draft.bId}
                onPress={() => pickOther(other.id)}
              />
            ))}
          </ScrollView>
        </>
      )}
      <Text style={styles.label}>{kindLabel.toUpperCase()}</Text>
      <View style={styles.wrap}>
        {KIND_CHOICES.map(kind => (
          <Chip
            key={kind}
            label={KIND_CHOICE_LABELS[kind]}
            on={kind === draft.kind}
            onPress={() => set({ kind })}
          />
        ))}
      </View>
      <Text style={styles.label}>{split && b ? `${a} about ${b}`.toUpperCase() : 'HOW THEY GET ALONG'}</Text>
      <FeelingRow
        value={draft.feeling}
        onChange={feeling => set({ feeling })}
      />
      {split ? (
        <>
          <Text style={styles.label}>{`${b || 'They'} about ${a}`.toUpperCase()}</Text>
          <FeelingRow
            value={draft.feelingBack as number}
            onChange={feelingBack => set({ feelingBack })}
          />
        </>
      ) : null}
      <CheckboxRow
        label="Feels different each way"
        checked={split}
        onToggle={() => set({ feelingBack: split ? undefined : draft.feeling })}
      />
      <Text style={styles.label}>HOW STRONG</Text>
      {followsTalks ? (
        <View style={styles.talks}>
          <Text style={styles.hint}>{talksHint}</Text>
          <Button
            size="sm"
            variant="secondary"
            onPress={() => set({ strengthByHand: true, strength: getTalkStrength(talks) })}
          >
            Set by hand
          </Button>
        </View>
      ) : (
        <View style={styles.row}>
          {STRENGTHS.map(strength => (
            <Chip
              key={strength}
              label={STRENGTH_LABELS[strength]}
              on={strength === draft.strength}
              onPress={() => set({ strength })}
            />
          ))}
          {withMe ? (
            <Chip
              label="Follow talks"
              on={false}
              onPress={() => set({ strengthByHand: false })}
            />
          ) : null}
        </View>
      )}
      <View style={styles.actions}>
        {editingId ? (
          <Button
            variant="ghost"
            onPress={remove}
          >
            {confirmRemove ? 'Tap again to remove' : 'Remove'}
          </Button>
        ) : null}
        <View style={styles.spacer} />
        <Button
          onPress={save}
          disabled={!draft.bId}
        >
          Save
        </Button>
      </View>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  row: { flexDirection: 'row', gap: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: Colors.border.default,
    backgroundColor: Colors.bg.input,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipOn: { backgroundColor: Colors.text.primary, borderColor: Colors.text.primary },
  chipText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  chipTextOn: { color: Colors.bg.black },
  feelings: { flexDirection: 'row', gap: 4 },
  feeling: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: Colors.bg.input,
  },
  feelingOn: { borderColor: Colors.text.primary, backgroundColor: Colors.text.lightest },
  feelingBar: { width: 22, height: 5, borderRadius: 3 },
  feelingText: { color: Colors.text.secondary, fontSize: 12, fontWeight: '600' },
  talks: { gap: 8, alignItems: 'flex-start' },
  hint: { color: Colors.text.muted, fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  spacer: { flex: 1 },
});
