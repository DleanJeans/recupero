import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BreathCircle } from '../../../components/parts/breath-circle';
import { ChoiceChips } from '../../../components/parts/choice-chips';
import { OptionCard } from '../../../components/parts/option-card';
import { OwnWordsInput } from '../../../components/parts/own-words-input';
import {
  MEET_STEPS,
  PART_FEARS,
  PART_JOBS,
  PART_MOMENTS,
  PART_ROLES,
  SENSATIONS,
  TOWARD_FEELINGS,
} from '../../../data/parts-guide';
import type { PartDraft } from '../../../types/part';
import { getDraftRole } from '../../../utils/part-utils';
import { BodyPicker } from './body-picker';
import { NameFields } from './name-fields';

const ROLE_ANSWERS = [
  { role: 'manager', label: 'Before anything goes wrong', hint: 'It plans, checks, pleases, pushes. A manager.' },
  { role: 'firefighter', label: 'Once I already feel bad', hint: 'It distracts, numbs, bursts out. A firefighter.' },
  { role: 'unknown', label: 'I can’t tell yet', hint: 'It waits beside you until you know.' },
] as const;

interface MeetAnswersProps {
  draft: PartDraft;
  /** The question is beside the answers, on a screen that isn't tall. */
  short: boolean;
  onChange: (values: Partial<PartDraft>) => void;
}

/** The ways to answer the question on screen. Typing own words and tapping an answer replace each other. */
export function MeetAnswers({ draft, short, onChange }: MeetAnswersProps) {
  switch (MEET_STEPS[draft.step]) {
    case 'moment':
      return (
        <View style={styles.answers}>
          <ChoiceChips
            options={PART_MOMENTS.map(moment => moment.text)}
            isOn={text => text === draft.moment}
            onPress={text => onChange({ moment: text === draft.moment ? '' : text, ownMoment: '' })}
          />
          <OwnWordsInput
            value={draft.ownMoment}
            onChangeText={ownMoment => onChange({ ownMoment, moment: '' })}
            placeholder="Or in your own words"
          />
        </View>
      );
    case 'settle':
      return (
        <View style={styles.breath}>
          <BreathCircle size={short ? 160 : 210} />
        </View>
      );
    case 'body':
      return (
        <View style={short ? styles.beside : styles.answers}>
          <BodyPicker
            height={short ? 246 : 380}
            value={draft.body}
            onChange={body => onChange({ body })}
          />
          <View style={short && styles.fill}>
            <ChoiceChips
              options={SENSATIONS}
              isOn={text => draft.sensations.includes(text)}
              onPress={text =>
                onChange({
                  sensations: draft.sensations.includes(text)
                    ? draft.sensations.filter(one => one !== text)
                    : [...draft.sensations, text],
                })
              }
            />
          </View>
        </View>
      );
    case 'toward':
      return (
        <ChoiceChips
          options={TOWARD_FEELINGS.map(feeling => feeling.text)}
          isOn={text => text === draft.toward}
          onPress={text => onChange({ toward: text === draft.toward ? '' : text })}
        />
      );
    case 'job':
      return (
        <View style={styles.answers}>
          <ChoiceChips
            options={PART_JOBS}
            isOn={text => text === draft.job}
            onPress={text => onChange({ job: text === draft.job ? '' : text, ownJob: '' })}
          />
          <OwnWordsInput
            value={draft.ownJob}
            onChangeText={ownJob => onChange({ ownJob, job: '' })}
            placeholder="Or what it said"
          />
        </View>
      );
    case 'fear':
      return (
        <View style={styles.answers}>
          <ChoiceChips
            options={PART_FEARS.map(fear => fear.text)}
            isOn={text => text === draft.fear}
            onPress={text => onChange({ fear: text === draft.fear ? '' : text, ownFear: '' })}
          />
          <OwnWordsInput
            value={draft.ownFear}
            onChangeText={ownFear => onChange({ ownFear, fear: '' })}
            placeholder="Or what it said"
          />
        </View>
      );
    case 'when':
      return (
        <View style={styles.answers}>
          {ROLE_ANSWERS.map(({ role, label, hint }) => (
            <OptionCard
              key={role}
              icon={PART_ROLES[role].icon}
              color={PART_ROLES[role].color}
              label={label}
              hint={hint}
              selected={getDraftRole(draft) === role}
              onPress={() => onChange({ role })}
            />
          ))}
        </View>
      );
    default:
      return (
        <NameFields
          draft={draft}
          onChange={onChange}
        />
      );
  }
}

const styles = StyleSheet.create({
  answers: { gap: 12 },
  breath: { paddingVertical: 24 },
  beside: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  fill: { flex: 1, minWidth: 0 },
});
