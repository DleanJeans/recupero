import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BODY_SPOTS, PART_QUESTIONS, PART_ROLES } from '../../data/parts-guide';
import { useTodayStr } from '../../hooks/use-today-str';
import { useBehaviorStore } from '../../store/behavior-store';
import { usePartsStore } from '../../store/parts-store';
import type { RootStackParamList } from '../../types/navigation';
import type { Part, PartQuestion } from '../../types/part';
import { capitalizeFirst } from '../../utils/behavior-group-utils';
import { Colors } from '../../utils/colors';
import { MS_PER_DAY } from '../../utils/date-utils';
import { getOpenQuestions } from '../../utils/part-utils';
import { AppIcon } from '../app-icon';
import { BehaviorIcon } from '../behavior-icon';
import { Button } from '../button';
import { ColumnFlow } from '../column-flow';
import { Text } from '../text';
import { PartAvatar } from './part-avatar';
import { PartButtonLabel } from './part-button-label';
import { PartDays } from './part-days';
import { PartFact, PartFactRow } from './part-fact';

const LINK_DAYS = 14;

interface PartDetailProps {
  part: Part;
  /** Beside the map the facts stay in one column. */
  narrow?: boolean;
  onOpenPart: (partId: string) => void;
  onAsk: (question: PartQuestion) => void;
}

/** What a part told the person, in one place. An exile is only greeted here, never questioned. */
export function PartDetail({ part, narrow, onOpenPart, onAsk }: PartDetailProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const parts = usePartsStore(state => state.parts);
  const markSeen = usePartsStore(state => state.markSeen);
  const today = useTodayStr();
  const seenToday = usePartsStore(state => part.id in (state.days.find(day => day.id === today)?.parts ?? {}));
  const behavior = useBehaviorStore(state => state.behaviors.find(item => item.id === part.behaviorId));
  const role = PART_ROLES[part.role];

  const partRow = (other: Part) => (
    <PartFactRow
      key={other.id}
      label={other.name}
      icon={
        <AppIcon
          value={other.icon}
          size={21}
        />
      }
      onPress={() => onOpenPart(other.id)}
    />
  );

  const getExileFacts = () => {
    const guards = parts.filter(other => other.guardsId === part.id);
    return [
      <PartFact
        key="known"
        label="You know it’s there"
        value="That’s enough for now."
      />,
      <PartFact
        key="guards"
        label="Guarded by"
        value={guards.length ? undefined : 'Nobody you’ve met yet'}
      >
        {guards.map(partRow)}
      </PartFact>,
      <PartFact
        key="greet"
        label="Something kind you could say to it"
        value="“I know you’re there. You don’t have to carry this alone.”"
      >
        <Button
          style={styles.greet}
          disabled={seenToday}
          onPress={() => markSeen(today, { [part.id]: '' })}
          accessibilityLabel={seenToday ? 'Said it today' : 'I said it'}
        >
          <PartButtonLabel label={seenToday ? 'Said it today' : 'I said it'}>
            <Ionicons
              name={seenToday ? 'checkmark' : 'heart'}
              size={18}
              color={Colors.text.primary}
            />
          </PartButtonLabel>
        </Button>
      </PartFact>,
      <PartFact
        key="further"
        label="Going further"
        value="Healing what an exile carries is work to do with an IFS therapist. Getting to know its guards already helps."
      />,
    ];
  };

  const getFacts = () => {
    const guarded = parts.find(other => other.id === part.guardsId);
    const open = getOpenQuestions(part);
    const since = Date.now() - LINK_DAYS * MS_PER_DAY;
    const logs = behavior?.logs.filter(log => log.timestamp >= since).length ?? 0;
    const spot = BODY_SPOTS.find(one => one.id === part.body)?.label;
    return [
      <PartFact
        key="job"
        label="What it does for you"
        value={part.job ?? 'Not asked yet'}
      />,
      part.fear ? (
        <PartFact
          key="fear"
          label="What it’s afraid would happen if it stopped"
          value={part.fear}
        />
      ) : null,
      guarded ? (
        <PartFact
          key="guarded"
          label="It stands guard over"
        >
          {partRow(guarded)}
        </PartFact>
      ) : null,
      part.like ? (
        <PartFact
          key="like"
          label="What you appreciate about it"
          value={part.like}
        />
      ) : null,
      <View
        key="body"
        style={styles.pair}
      >
        <PartFact
          half
          label="You feel it in"
          value={spot ?? 'Not sure yet'}
        />
        <PartFact
          half
          label="It feels"
          value={part.sensations.length ? capitalizeFirst(part.sensations.join(', ').toLowerCase()) : 'Not sure yet'}
        />
      </View>,
      <PartFact
        key="days"
        label="When it showed up, last 14 days"
      >
        <PartDays part={part} />
      </PartFact>,
      behavior ? (
        <PartFact
          key="behavior"
          label={`Linked behavior, last ${LINK_DAYS} days`}
        >
          <PartFactRow
            label={behavior.name}
            icon={
              <BehaviorIcon
                behavior={behavior}
                size={21}
              />
            }
            value={`${logs} ${logs === 1 ? 'log' : 'logs'}`}
            onPress={() => navigation.navigate('BehaviorLog', { behaviorId: behavior.id })}
          />
        </PartFact>
      ) : null,
      <PartFact
        key="open"
        label={open.length ? 'Still to ask' : 'You’ve asked everything for now'}
      >
        {open.map(question => (
          <PartFactRow
            key={question}
            label={PART_QUESTIONS[question].question}
            icon={
              <Ionicons
                name="chatbubble-ellipses"
                size={18}
                color={Colors.text.secondary}
              />
            }
            onPress={() => onAsk(question)}
          />
        ))}
      </PartFact>,
      part.age ? (
        <PartFact
          key="age"
          label="How old it thinks you are"
          value={part.age}
        />
      ) : null,
    ].filter(fact => fact != null);
  };

  const facts = part.role === 'exile' ? getExileFacts() : getFacts();
  return (
    <View style={styles.detail}>
      <View style={styles.who}>
        <PartAvatar
          icon={part.icon}
          role={part.role}
          size={74}
        />
        <View style={styles.names}>
          <Text
            style={styles.name}
            numberOfLines={2}
          >
            {part.name}
          </Text>
          <Text style={[styles.role, { color: role.color }]}>{role.label}</Text>
        </View>
      </View>
      {narrow ? <View style={styles.facts}>{facts}</View> : <ColumnFlow gap={10}>{facts}</ColumnFlow>}
    </View>
  );
}

const styles = StyleSheet.create({
  detail: { gap: 14 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  names: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 23, lineHeight: 28, fontWeight: '700' },
  role: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  facts: { gap: 10 },
  pair: { flexDirection: 'row', gap: 10 },
  greet: { marginTop: 10 },
});
