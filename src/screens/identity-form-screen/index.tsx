import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../components/app-icon';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { EmojiPicker } from '../../components/emoji-picker';
import { FormActions } from '../../components/form-actions';
import { IdentityCard } from '../../components/identity/identity-card';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text, TextInput } from '../../components/text';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useVotesOf } from '../../hooks/use-identity-votes';
import { useBehaviorStore } from '../../store/behavior-store';
import { useIdentitiesStore } from '../../store/identities-store';
import { useSettingsStore } from '../../store/settings-store';
import type { IdentityVoter } from '../../types/identity';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  type IdentityAnswer,
  MAX_IDENTITY_TEXT,
  matchHabits,
  type SuggestedHabit,
} from '../../utils/identity-answer-utils';
import { formatTargetGoal, getDailyTargets, getTargetName, makeTargetVoter } from '../../utils/identity-target-utils';
import {
  CATEGORY_VOTER,
  cleanIdentityText,
  DEFAULT_IDENTITY_ICON,
  getDefaultVoteMode,
  IDENTITY_COLORS,
  IDENTITY_STARTERS,
  makeCategoryVoter,
  replaceIdentityRest,
  splitIdentityText,
} from '../../utils/identity-utils';
import { StackBehaviorPickerModal } from '../behavior-screen/components/stack-behavior-picker-modal';
import { OptionPickerModal } from '../project-node-form-screen/components/option-picker-modal';
import { CategoryVoterRow } from './components/category-voter-row';
import { DescribeCard } from './components/describe-card';
import { SuggestedHabitRow } from './components/suggested-habit-row';
import { TargetRow } from './components/target-row';
import { VoterRow } from './components/voter-row';

type IdentityFormRoute = NativeStackScreenProps<RootStackParamList, 'IdentityForm'>['route'];

/** What the form had before Google filled it in, and the other wordings Google gave. */
interface Filled {
  before: { text: string; icon: string; voters: IdentityVoter[] };
  sayings: string[];
}

/** Makes or changes an identity: its sentence, icon, colour and the behaviours that vote for it. */
export function IdentityFormScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const identityId = useRoute<IdentityFormRoute>().params?.identityId;
  const existing = useIdentitiesStore(
    useCallback(state => state.identities.find(item => item.id === identityId), [identityId]),
  );
  const count = useIdentitiesStore(state => state.identities.length);
  const addIdentity = useIdentitiesStore(state => state.addIdentity);
  const updateIdentity = useIdentitiesStore(state => state.updateIdentity);
  const removeIdentity = useIdentitiesStore(state => state.removeIdentity);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const categories = useBehaviorStore(state => state.categories);
  const [text, setText] = useState(existing?.text ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? DEFAULT_IDENTITY_ICON);
  const [color, setColor] = useState(existing?.color ?? IDENTITY_COLORS[count % IDENTITY_COLORS.length]);
  const [voters, setVoters] = useState<IdentityVoter[]>(existing?.voters ?? []);
  const addBehavior = useBehaviorStore(state => state.addBehavior);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const [picking, setPicking] = useState<'behaviors' | 'target'>();
  const [description, setDescription] = useState('');
  const [filled, setFilled] = useState<Filled | null>(null);
  const [habits, setHabits] = useState<SuggestedHabit[]>([]);
  const { prefix, rest } = splitIdentityText(text);
  const { stats } = useVotesOf(voters);
  const leave = useDiscardGuard(
    useFormChanged([cleanIdentityText(text), icon, color, voters, description.trim(), habits]),
  );

  const handleSave = () => {
    const sentence = cleanIdentityText(text);
    if (!sentence) {
      Alert.alert('Finish the sentence', `${prefix} takes care of my body, for example.`);
      return;
    }
    const made = habits
      .filter(({ on }) => on)
      .map(
        ({ name, type }): IdentityVoter => ({
          behaviorId: addBehavior(name, type),
          mode: type === 'undesirable' ? 'urge' : 'log',
        }),
      );
    const input = { text: sentence, icon: icon || DEFAULT_IDENTITY_ICON, color, voters: [...voters, ...made] };
    if (existing) updateIdentity(existing.id, input);
    else addIdentity(input);
    leave();
    navigation.goBack();
  };

  const handleDelete = () => {
    if (!existing) return;
    Alert.alert('Delete identity?', `"${existing.text}" goes away. The logs that voted for it stay.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeIdentity(existing.id);
          leave();
          navigation.navigate('Identity');
        },
      },
    ]);
  };

  const fillIn = (answer: IdentityAnswer) => {
    // Asking again starts from what was there before the first answer
    const before = filled?.before ?? { text, icon, voters };
    const pickable = hidePrivate ? behaviors.filter(behavior => !behavior.private) : behaviors;
    const found = matchHabits(answer, pickable, categories);
    setFilled({ before, sayings: [answer.text, ...answer.others] });
    setText(answer.text);
    setIcon(answer.icon ?? before.icon);
    setVoters([
      ...before.voters,
      ...found.voters.filter(voter => before.voters.every(({ behaviorId }) => behaviorId !== voter.behaviorId)),
    ]);
    setHabits(found.suggested);
  };

  const undoFill = () => {
    if (!filled) return;
    setText(filled.before.text);
    setIcon(filled.before.icon);
    setVoters(filled.before.voters);
    setHabits([]);
    setFilled(null);
  };

  const removeVoter = (id: string) => setVoters(current => current.filter(({ behaviorId }) => behaviorId !== id));
  const targets = getDailyTargets(categories)
    .map(target => ({ ...target, voter: makeTargetVoter(target.category.id, target.field.key) }))
    .filter(({ voter }) => voters.every(({ behaviorId }) => behaviorId !== voter.behaviorId));

  const addTarget = (id: string) => {
    setPicking(undefined);
    const picked = targets.find(({ voter }) => voter.behaviorId === id);
    if (picked) setVoters(current => [...current, picked.voter]);
  };

  const addVoters = (ids: string[]) => {
    setPicking(undefined);
    setVoters(current => [
      ...current,
      ...ids.flatMap(id => {
        if (id.startsWith(CATEGORY_VOTER)) return [makeCategoryVoter(id.slice(CATEGORY_VOTER.length), behaviors)];
        const behavior = behaviors.find(item => item.id === id);
        return behavior ? [{ behaviorId: id, mode: getDefaultVoteMode(behavior) }] : [];
      }),
    ]);
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title={existing ? 'Edit identity' : 'New identity'}
        showBalance={false}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <ColumnFlow gap={18}>
          <View style={styles.section}>
            {!existing && (
              <DescribeCard
                value={description}
                onChangeText={setDescription}
                filled={filled != null}
                onAnswer={fillIn}
                onUndo={undoFill}
              />
            )}
            <IdentityCard
              identity={{ text: cleanIdentityText(text), icon, color }}
              stats={stats}
            />
            <View style={styles.sentence}>
              <EmojiPicker
                value={icon}
                onChangeText={setIcon}
                nameHint={rest}
                style={styles.icon}
              />
              <View style={styles.inputColumn}>
                <Text style={styles.prefix}>{prefix}</Text>
                <TextInput
                  style={styles.input}
                  value={rest}
                  onChangeText={next => setText(current => replaceIdentityRest(current, next))}
                  placeholder="takes care of my body"
                  placeholderTextColor={Colors.text.faint}
                  maxLength={MAX_IDENTITY_TEXT}
                  autoCapitalize="none"
                  accessibilityLabel={`${prefix}…`}
                />
              </View>
            </View>
            {filled && filled.sayings.length > 1 && (
              <View style={styles.starters}>
                {filled.sayings.map(saying => (
                  <Pressable
                    key={saying}
                    style={({ pressed }) => [
                      styles.starter,
                      saying === text && styles.starterOn,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setText(saying)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: saying === text }}
                  >
                    <Text
                      style={[styles.starterText, saying === text && styles.starterTextOn]}
                      numberOfLines={1}
                    >
                      {splitIdentityText(saying).rest}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            {!filled && rest.trim() === '' && (
              <View style={styles.starters}>
                {IDENTITY_STARTERS.map(starter => (
                  <Pressable
                    key={starter}
                    style={({ pressed }) => [styles.starter, pressed && styles.pressed]}
                    onPress={() => setText(`who ${starter} `)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.starterText}>{starter}…</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <CueSectionLabel>Colour</CueSectionLabel>
            <View style={styles.colors}>
              {IDENTITY_COLORS.map(item => (
                <Pressable
                  key={item}
                  style={[styles.swatch, { backgroundColor: item }, item === color && styles.swatchOn]}
                  onPress={() => setColor(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Colour ${item}`}
                  accessibilityState={{ selected: item === color }}
                />
              ))}
            </View>
          </View>
          <View style={styles.section}>
            <CueSectionLabel>What counts as a vote</CueSectionLabel>
            {voters.map(voter => {
              const { behaviorId } = voter;
              if (voter.mode === 'target') {
                return (
                  <TargetRow
                    key={behaviorId}
                    voter={voter}
                    onRemove={() => removeVoter(behaviorId)}
                  />
                );
              }
              const change = (next: IdentityVoter) =>
                setVoters(current => current.map(item => (item === voter ? next : item)));
              if (voter.categoryId) {
                return (
                  <CategoryVoterRow
                    key={behaviorId}
                    voter={voter}
                    voters={voters}
                    onChange={change}
                    onRemove={() => removeVoter(behaviorId)}
                  />
                );
              }
              const behavior = behaviors.find(item => item.id === behaviorId);
              if (!behavior) return null;
              return (
                <VoterRow
                  key={behaviorId}
                  behavior={behavior}
                  voter={voter}
                  onChange={change}
                  onRemove={() => removeVoter(behaviorId)}
                />
              );
            })}
            {habits.map(habit => (
              <SuggestedHabitRow
                key={habit.name}
                habit={habit}
                onToggle={() =>
                  setHabits(current => current.map(item => (item === habit ? { ...item, on: !item.on } : item)))
                }
              />
            ))}
            <Button onPress={() => setPicking('behaviors')}>+ Add behaviors or categories</Button>
            {targets.length > 0 && <Button onPress={() => setPicking('target')}>+ Add a daily target</Button>}
            <Text style={styles.hint}>Logs you already have count too, until they decay.</Text>
          </View>
        </ColumnFlow>
        <FormActions
          saveLabel={existing ? 'Save identity' : 'Create identity'}
          onSave={handleSave}
          deleteLabel="Delete identity"
          onDelete={existing ? handleDelete : undefined}
        />
      </ScrollView>
      <StackBehaviorPickerModal
        visible={picking === 'behaviors'}
        excludeIds={voters.map(({ behaviorId }) => behaviorId)}
        onClose={() => setPicking(undefined)}
        onPickMany={addVoters}
        categoryIdPrefix={CATEGORY_VOTER}
      />
      {picking === 'target' && (
        <OptionPickerModal
          title="Daily targets"
          options={targets.map(({ category, field, voter }) => ({
            id: voter.behaviorId,
            label: getTargetName(field),
            leading: (
              <AppIcon
                value={category.emoji}
                fallback="🎯"
                size={22}
              />
            ),
            subtitle: `${category.name} · ${formatTargetGoal(field)} a day`,
          }))}
          emptyText="No daily targets left."
          onPick={addTarget}
          onClose={() => setPicking(undefined)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 22, paddingHorizontal: 16 },
  section: { gap: 10 },
  sentence: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 6 },
  icon: { width: 48 },
  inputColumn: { flex: 1, minWidth: 0, gap: 4 },
  prefix: { color: Colors.text.light, fontSize: 13 },
  input: {
    height: 48,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 16,
  },
  starters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  starter: {
    maxWidth: '100%',
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 18,
    backgroundColor: Colors.bg.input,
  },
  starterOn: { backgroundColor: Colors.text.primary },
  starterText: { color: Colors.text.secondary, fontSize: 14 },
  starterTextOn: { color: Colors.bg.dark },
  pressed: { opacity: 0.7 },
  colors: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  swatch: { width: 38, height: 38, borderRadius: 19, borderWidth: 3, borderColor: 'transparent' },
  swatchOn: { borderColor: Colors.text.primary },
  hint: { color: Colors.text.light, fontSize: 13, paddingHorizontal: 4 },
});
