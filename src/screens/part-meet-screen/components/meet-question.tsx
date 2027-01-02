import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { Text } from '../../../components/text';
import { MEET_STEPS, SELF_COLOR } from '../../../data/parts-guide';
import type { PartDraft } from '../../../types/part';
import { PART_TEXT } from '../../../utils/part-styles';
import { getDraftIcon } from '../../../utils/part-utils';
import { WhyNote } from './why-note';

interface Question {
  title: string;
  text?: string;
  why?: string;
}

function getQuestion(draft: PartDraft): Question {
  if (draft.blocked) {
    return {
      title: 'That’s a second part talking',
      text: 'It doesn’t like what the first part does, and it has its reasons. Ask it inside: “Could you give me a little space, so I can hear this one out? I’ll come back to you.”',
    };
  }
  switch (MEET_STEPS[draft.step]) {
    case 'moment':
      return {
        title: 'What did you do lately that you didn’t really want to do?',
        why: 'Something in you had a reason to do it. IFS calls that something a part. You have many, and none of them are bad.',
      };
    case 'settle':
      return {
        title: 'Slow down for three breaths',
        text: draft.partId
          ? 'Then think of this part and wait. A thought, a feeling, a picture, a tight spot. Any of it counts.'
          : 'Then go back to that moment in your mind and notice what’s there. A thought, a feeling, a picture, a tight spot. Any of it counts.',
      };
    case 'body':
      return {
        title: 'Where do you notice it?',
        text: 'Tap a spot, then how it feels. Plenty of people feel nothing at first, so skipping is fine.',
      };
    case 'toward':
      return {
        title: 'How do you feel toward it right now?',
        why: 'This one matters most. Your answer shows whether you are listening, or whether another part has stepped in front of you.',
      };
    case 'job':
      return {
        title: 'Ask it: “What are you trying to do for me?”',
        why: 'Ask, then wait. Don’t work the answer out. Even parts that cause trouble are trying to help somehow.',
      };
    case 'fear':
      return {
        title: '“What are you afraid would happen if you stopped?”',
        why: 'The answer often points to a softer part it stands guard over. We only note that one on the map, and leave it in peace.',
      };
    case 'when':
      return {
        title: 'When does it step in?',
        text: `This decides where it goes on your map.${draft.moment && !draft.role ? ' My guess is marked. Change it if it’s wrong.' : ''}`,
      };
    default:
      return {
        title: draft.partId ? 'Does the name still fit?' : 'What would it like to be called?',
        text: 'Thank it for talking with you, if you can mean it.',
      };
  }
}

interface MeetQuestionProps {
  draft: PartDraft;
}

/** What is asked right now, in our own words. */
export function MeetQuestion({ draft }: MeetQuestionProps) {
  const { title, text, why } = getQuestion(draft);
  return (
    <View style={styles.question}>
      {/* With two parts in play, or one met before, say which one this is about */}
      {draft.name && MEET_STEPS[draft.step] !== 'name' && !draft.blocked ? (
        <View style={styles.who}>
          <AppIcon
            value={getDraftIcon(draft)}
            size={19}
          />
          <Text
            style={styles.whoName}
            numberOfLines={1}
          >
            {draft.name}
          </Text>
        </View>
      ) : null}
      <Text style={styles.title}>{title}</Text>
      {text ? <Text style={styles.text}>{text}</Text> : null}
      {why ? <WhyNote>{why}</WhyNote> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  question: { gap: 10 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  whoName: { flex: 1, color: SELF_COLOR, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  title: { color: '#fff', fontSize: 24, lineHeight: 30, fontWeight: '700' },
  text: { color: PART_TEXT, fontSize: 16, lineHeight: 23 },
});
