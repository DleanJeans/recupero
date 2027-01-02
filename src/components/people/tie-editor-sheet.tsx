import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { usePeopleStore } from '../../store/people-store';
import { buildTie, formFromTie, type TieForm } from '../../utils/add-ties-utils';
import { Colors } from '../../utils/colors';
import {
  countRecentTalks,
  findTie,
  getTalkStrength,
  ME_ID,
  RELATION_CHOICES,
  RELATION_LABELS,
  type RelationChoice,
  STRENGTH_LABELS,
  STRENGTHS,
} from '../../utils/people-map-utils';
import { getDeducedTies } from '../../utils/tie-deduction-utils';
import { Button } from '../button';
import { CheckboxRow } from '../checkbox-row';
import { SheetDialog } from '../sheet-dialog';
import { Text } from '../text';
import { FeelingRow } from './feeling-row';
import { TieChip } from './tie-chip';

interface TieEditorSheetProps {
  /** The tie to change. Without it, the one between the two people, made if there is none yet. */
  tieId?: string;
  /** Whose side the tie is shown from (you when left out)... */
  aId?: string;
  /** ...and who it is with. */
  bId?: string;
  /** What to pick first for a new tie, when nothing else says. */
  suggest?: RelationChoice;
  onClose: () => void;
  /** Just the fields, to open in place under a row instead of in a sheet. */
  inline?: boolean;
}

/** Change how two people are linked, how they get along (each way, if it differs) and how strong the tie is. */
export function TieEditorSheet({ tieId, aId, bId, suggest, onClose, inline }: TieEditorSheetProps) {
  const ties = usePeopleStore(state => state.ties);
  const people = usePeopleStore(state => state.people);
  const contacts = usePeopleStore(state => state.contacts);
  const addTie = usePeopleStore(state => state.addTie);
  const updateTie = usePeopleStore(state => state.updateTie);
  const removeTie = usePeopleStore(state => state.removeTie);
  const now = useMinuteTick();
  const labelOf = usePersonLabel();
  // Fixed while open, so Remove doesn't change what is on screen
  const [{ editingId, fromId, otherId, initial }] = useState(() => {
    const from = aId ?? ME_ID;
    const tie = ties.find(item => item.id === tieId) ?? (bId ? findTie(ties, from, bId) : undefined);
    const viewer = tie && tie.aId !== from && tie.bId !== from ? tie.aId : from;
    const other = tie ? (tie.aId === viewer ? tie.bId : tie.aId) : (bId ?? '');
    const form: TieForm = tie
      ? formFromTie(tie, viewer)
      : {
          relation: getDeducedTies(ties).get(viewer)?.get(other) ?? suggest ?? 'friend',
          feeling: 1,
          strength: 2,
          strengthByHand: false,
        };
    return { editingId: tie?.id, fromId: viewer, otherId: other, initial: form };
  });
  const [draft, setDraft] = useState<TieForm>(initial);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const set = (patch: Partial<TieForm>) => setDraft(current => ({ ...current, ...patch }));
  const nameOf = (id: string) => {
    const person = people.find(one => one.id === id);
    return id === ME_ID ? 'You' : person ? labelOf(person) : 'Someone';
  };

  const withMe = fromId === ME_ID || otherId === ME_ID;
  const talks = withMe ? countRecentTalks(fromId === ME_ID ? otherId : fromId, contacts, now) : 0;
  const followsTalks = withMe && !draft.strengthByHand;
  const split = draft.feelingBack != null;
  const a = nameOf(fromId);
  const b = nameOf(otherId);
  const kindLabel = `${b === 'You' ? 'You are' : `${b} is`} ${a === 'You' ? 'your' : `${a}'s`}`;

  const talkStrength = STRENGTH_LABELS[getTalkStrength(talks)].toLowerCase();
  const talkCount = `${talks} ${talks === 1 ? 'talk' : 'talks'}`;
  const talksHint = `Follows how often you talk: ${talkCount} in the last 90 days, so ${talkStrength}.`;

  const save = () => {
    const tie = buildTie(fromId, otherId, draft, contacts, now);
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

  const fields = (
    <>
      <Text style={styles.label}>{kindLabel.toUpperCase()}</Text>
      <View style={styles.wrap}>
        {RELATION_CHOICES.map(relation => (
          <TieChip
            key={relation}
            label={RELATION_LABELS[relation]}
            on={relation === draft.relation}
            onPress={() => set({ relation })}
          />
        ))}
      </View>
      <Text style={styles.label}>{split ? `${a} about ${b}`.toUpperCase() : 'HOW THEY GET ALONG'}</Text>
      <FeelingRow
        value={draft.feeling}
        onChange={feeling => set({ feeling })}
      />
      {split ? (
        <>
          <Text style={styles.label}>{`${b} about ${a}`.toUpperCase()}</Text>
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
        <View style={styles.wrap}>
          {STRENGTHS.map(strength => (
            <TieChip
              key={strength}
              label={STRENGTH_LABELS[strength]}
              on={strength === draft.strength}
              onPress={() => set({ strength })}
            />
          ))}
          {withMe ? (
            <TieChip
              label="Follow talks"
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
        <Button onPress={save}>Save</Button>
      </View>
    </>
  );

  if (inline) return <View style={styles.inline}>{fields}</View>;
  return (
    <SheetDialog
      title={`${a} and ${b}`}
      onClose={onClose}
    >
      {fields}
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  inline: { gap: 10, paddingHorizontal: 4, paddingBottom: 8 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  talks: { gap: 8, alignItems: 'flex-start' },
  hint: { color: Colors.text.muted, fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  spacer: { flex: 1 },
});
