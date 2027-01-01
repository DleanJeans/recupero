import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { usePeopleStore } from '../../store/people-store';
import { Colors } from '../../utils/colors';
import {
  describeTieKind,
  FEELING_COLORS,
  FEELING_LABELS,
  findTie,
  getMyLink,
  ME_ID,
  orientTie,
} from '../../utils/people-map-utils';
import { getSelfEmoji } from '../../utils/self-utils';
import { AppIcon } from '../app-icon';
import { Text } from '../text';

interface Row {
  key: string;
  tieId?: string;
  otherId: string;
  kind: string;
  feeling: number;
  feelingBack?: number;
  strength: number;
}

interface PersonTieRowsProps {
  personId: string;
  /** Opens a tie (or a new one with `otherId`, for your line before it is set). */
  onEdit: (tieId: string | undefined, otherId: string) => void;
  /** The row whose `openContent` shows under it. */
  open?: { tieId?: string; otherId: string };
  openContent?: React.ReactNode;
}

/** Everyone this person has a line to: who they are to them, how they get along and how strong it is. */
export function PersonTieRows({ personId, onEdit, open, openContent }: PersonTieRowsProps) {
  const ties = usePeopleStore(state => state.ties);
  const people = usePeopleStore(state => state.people);
  const myEmoji = usePeopleStore(state => getSelfEmoji(state.selfProfile[0]));
  const contacts = usePeopleStore(state => state.contacts);
  const now = useMinuteTick();
  const labelOf = usePersonLabel();
  const rows = useMemo(() => {
    const myStrength = (id: string) => getMyLink(id, ties, contacts, now).strength;
    const list: Row[] = ties
      .filter(tie => tie.aId === personId || tie.bId === personId)
      .map(tie => {
        const link = orientTie(tie, personId);
        const withMe = link.toId === ME_ID || personId === ME_ID;
        return {
          key: tie.id,
          tieId: tie.id,
          otherId: link.toId,
          kind: describeTieKind(tie, personId),
          feeling: link.feeling,
          feelingBack: link.feelingBack,
          strength: withMe ? myStrength(personId === ME_ID ? link.toId : personId) : link.strength,
        };
      });
    // Your line to them is there even before you set it
    if (personId !== ME_ID && !findTie(ties, ME_ID, personId)) {
      list.unshift({ key: 'me', otherId: ME_ID, kind: 'Not set', feeling: 0, strength: myStrength(personId) });
    }
    return list;
  }, [ties, personId, contacts, now]);

  return (
    <View style={styles.list}>
      {rows.map(row => {
        const other = people.find(person => person.id === row.otherId);
        const name = row.otherId === ME_ID ? 'You' : other ? labelOf(other) : 'Someone';
        const isOpen = open != null && open.tieId === row.tieId && open.otherId === row.otherId;
        return (
          <React.Fragment key={row.key}>
            <Pressable
              onPress={() => onEdit(row.tieId, row.otherId)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={`${name}, ${row.kind}, ${FEELING_LABELS[row.feeling]}`}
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
