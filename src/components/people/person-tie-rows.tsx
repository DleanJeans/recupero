import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { usePeopleStore } from '../../store/people-store';
import { Colors } from '../../utils/colors';
import { FEELING_COLORS, FEELING_LABELS, ME_ID, type RelationChoice } from '../../utils/people-map-utils';
import { getSelfEmoji } from '../../utils/self-utils';
import { getTieRows, type TieRow } from '../../utils/tie-list-utils';
import { AppIcon } from '../app-icon';
import { Text } from '../text';

interface PersonTieRowsProps {
  personId: string;
  /** Opens a tie (or a new one with `otherId`, for your line before it is set). */
  onEdit: (tieId: string | undefined, otherId: string, suggest?: RelationChoice) => void;
  /** The rows to show, when the list is narrowed or put in order. Left out for all of them. */
  rows?: TieRow[];
  /** The row whose `openContent` shows under it. */
  open?: { tieId?: string; otherId: string };
  openContent?: React.ReactNode;
}

/**
 * Everyone this person has a line to: who they are to them, how they get along and how strong it is. Then those the
 * other ties make a relative of theirs, though no tie between the two was set.
 */
export function PersonTieRows({ personId, onEdit, open, openContent, rows: shown }: PersonTieRowsProps) {
  const ties = usePeopleStore(state => state.ties);
  const people = usePeopleStore(state => state.people);
  const myEmoji = usePeopleStore(state => getSelfEmoji(state.selfProfile[0]));
  const contacts = usePeopleStore(state => state.contacts);
  const now = useMinuteTick();
  const labelOf = usePersonLabel();
  const all = useMemo(
    () => getTieRows(personId, ties, new Set(people.map(person => person.id)), contacts, now),
    [ties, people, personId, contacts, now],
  );
  const rows = shown ?? all;

  return (
    <View style={styles.list}>
      {rows.map(row => {
        const other = people.find(person => person.id === row.otherId);
        const name = row.otherId === ME_ID ? 'You' : other ? labelOf(other) : 'Someone';
        const isOpen = open != null && open.tieId === row.tieId && open.otherId === row.otherId;
        return (
          <React.Fragment key={row.key}>
            <Pressable
              onPress={() => onEdit(row.tieId, row.otherId, row.relation === 'family' ? 'relative' : undefined)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={[name, row.kind, row.noFeeling ? '' : FEELING_LABELS[row.feeling]]
                .filter(Boolean)
                .join(', ')}
            >
              <AppIcon
                value={row.otherId === ME_ID ? myEmoji : (other?.emoji ?? '🧑')}
                size={18}
                boxSize={22}
                imageRadius={11}
              />
              <Text
                style={styles.name}
                numberOfLines={1}
              >
                {name}
              </Text>
              <Text
                style={styles.kind}
                numberOfLines={1}
              >
                {row.kind}
              </Text>
              {row.noFeeling ? null : (
                <>
                  <Text
                    style={styles.feeling}
                    numberOfLines={1}
                  >
                    <Text style={{ color: FEELING_COLORS[row.feeling] }}>{FEELING_LABELS[row.feeling]}</Text>
                    {row.feelingBack != null ? (
                      <Text style={{ color: FEELING_COLORS[row.feelingBack] }}>
                        {` / ${FEELING_LABELS[row.feelingBack]}`}
                      </Text>
                    ) : null}
                  </Text>
                  <View style={styles.bars}>
                    {[1, 2, 3].map(step => (
                      <View
                        key={step}
                        style={[styles.bar, step <= row.strength && styles.barOn]}
                      />
                    ))}
                  </View>
                </>
              )}
            </Pressable>
            {isOpen ? openContent : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  pressed: { opacity: 0.7 },
  name: { flex: 1, color: Colors.text.primary, fontSize: 14 },
  kind: { color: Colors.text.muted, fontSize: 12, flexShrink: 0 },
  feeling: { fontSize: 12, fontWeight: '600', flexShrink: 0 },
  bars: { flexDirection: 'row', gap: 2, flexShrink: 0 },
  bar: { width: 4, height: 12, borderRadius: 1, backgroundColor: Colors.border.dim },
  barOn: { backgroundColor: Colors.text.secondary },
});
