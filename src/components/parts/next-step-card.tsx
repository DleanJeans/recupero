import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { MEET_STEPS, SELF_COLOR } from '../../data/parts-guide';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { usePartMeeting } from '../../hooks/use-part-meeting';
import { usePartsStore } from '../../store/parts-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getDraftName, getPartsNextStep } from '../../utils/part-utils';
import { Button } from '../button';
import { Text } from '../text';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface NextStepCardProps {
  /** Opens the sheet that asks a part what it is afraid of. */
  onAsk: (partId: string) => void;
}

/** One small thing to do next: a meeting to finish, a kind of part not met yet, or a question still open. */
export function NextStepCard({ onAsk }: NextStepCardProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const parts = usePartsStore(state => state.parts);
  const drafts = usePartsStore(state => state.drafts);
  const dropDraft = usePartsStore(state => state.dropDraft);
  const updatePart = usePartsStore(state => state.updatePart);
  const { meet, resume } = usePartMeeting();
  const now = useMinuteTick();
  const step = useMemo(() => getPartsNextStep(parts, drafts, now), [parts, drafts, now]);

  const view = ((): { icon: IconName; title: string; hint: string; onPress: () => void; onClose?: () => void } => {
    switch (step.kind) {
      case 'resume': {
        const { id, step: at } = step.draft;
        const name = getDraftName(step.draft);
        return {
          icon: 'play-circle',
          title: 'Carry on',
          hint: `${name ? `${name}, q` : 'Q'}uestion ${at + 1} of ${MEET_STEPS.length}`,
          onPress: () => resume(id),
          onClose: () =>
            Alert.alert('Forget this one?', 'The answers so far go away. Your map stays as it is.', [
              { text: 'Keep it', style: 'cancel' },
              { text: 'Forget it', style: 'destructive', onPress: () => dropDraft(id) },
            ]),
        };
      }
      case 'first':
        return {
          icon: 'play-circle',
          title: 'Meet your first part',
          hint: '5 minutes. Stop anytime.',
          onPress: () => meet(),
        };
      case 'visit':
        return {
          icon: 'time',
          title: `Visit ${step.part.name} again`,
          hint: 'You wanted to come back to it',
          onPress: () => meet(step.part.id),
          onClose: () => updatePart(step.part.id, { visitAt: undefined }),
        };
      case 'firefighter':
        return {
          icon: 'flame',
          title: 'Next: find a firefighter',
          hint: 'It jumps in once you feel bad',
          onPress: () => meet(),
        };
      case 'manager':
        return {
          icon: 'shield-checkmark',
          title: 'Next: find a manager',
          hint: 'It works hard so nothing goes wrong',
          onPress: () => meet(),
        };
      case 'ask':
        return {
          icon: 'chatbubble-ellipses',
          title: `Ask ${step.part.name}`,
          hint: 'What is it afraid of?',
          onPress: () => onAsk(step.part.id),
        };
      default:
        return {
          icon: 'checkmark-circle',
          title: 'Nothing to do next',
          hint: 'Check in when you feel like it',
          onPress: () => navigation.navigate('PartCheckIn'),
        };
    }
  })();

  return (
    <View style={styles.card}>
      <Pressable
        style={({ pressed }) => [styles.press, pressed && styles.pressed]}
        onPress={view.onPress}
        accessibilityRole="button"
      >
        <Ionicons
          name={view.icon}
          size={25}
          color={SELF_COLOR}
        />
        <View style={styles.texts}>
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {view.title}
          </Text>
          <Text
            style={styles.hint}
            numberOfLines={1}
          >
            {view.hint}
          </Text>
        </View>
        {view.onClose ? null : (
          <Ionicons
            name="chevron-forward"
            size={18}
            color={Colors.text.muted}
          />
        )}
      </Pressable>
      {view.onClose ? (
        <Button
          variant="icon"
          onPress={view.onClose}
          accessibilityLabel="Not now"
        >
          <Ionicons
            name="close"
            size={20}
            color={Colors.text.muted}
          />
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 68,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: Colors.bg.card,
    paddingRight: 4,
  },
  press: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 14,
    paddingRight: 8,
  },
  pressed: { opacity: 0.7 },
  texts: { flex: 1, minWidth: 0 },
  title: { color: Colors.text.primary, fontSize: 16, lineHeight: 21, fontWeight: '700' },
  hint: { color: '#b5b5b5', fontSize: 14, lineHeight: 19 },
});
