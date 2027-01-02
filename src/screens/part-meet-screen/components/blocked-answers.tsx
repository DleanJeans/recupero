import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { OptionCard } from '../../../components/parts/option-card';
import { Text } from '../../../components/text';
import { PART_ROLES } from '../../../data/parts-guide';
import { Colors } from '../../../utils/colors';
import { getBlockingPart } from '../../../utils/part-utils';

interface BlockedAnswersProps {
  toward: string;
  onSpace: () => void;
  onMeetIt: () => void;
  onStop: () => void;
}

/** Another part stepped in front: it gives some room, it goes first, or the person stops here. */
export function BlockedAnswers({ toward, onSpace, onMeetIt, onStop }: BlockedAnswersProps) {
  return (
    <View style={styles.answers}>
      <View style={styles.says}>
        <View style={styles.hand}>
          <Ionicons
            name="hand-left"
            size={24}
            color={Colors.text.secondary}
          />
        </View>
        <Text style={styles.quote}>{getBlockingPart(toward)?.says}</Text>
      </View>
      <OptionCard
        icon="checkmark-circle"
        label="It gave me some space"
        hint="Check how you feel now"
        onPress={onSpace}
      />
      <OptionCard
        icon="swap-horizontal"
        label="It won’t, so I’ll meet that one first"
        hint="The first part stays saved for later"
        onPress={onMeetIt}
      />
      <OptionCard
        icon="pause-circle"
        label="It won’t, and I’d rather stop here"
        hint="That’s a good place to stop. Nothing gets forced."
        onPress={onStop}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  answers: { gap: 10 },
  says: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 2 },
  hand: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: PART_ROLES.unknown.color,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quote: { flex: 1, color: Colors.text.primary, fontSize: 18, lineHeight: 24, fontWeight: '700' },
});
