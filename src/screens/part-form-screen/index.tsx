import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BehaviorIcon } from '../../components/behavior-icon';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { EmojiPicker } from '../../components/emoji-picker';
import { FormActions } from '../../components/form-actions';
import { ChoiceChips } from '../../components/parts/choice-chips';
import { OwnWordsInput } from '../../components/parts/own-words-input';
import { PartFactRow } from '../../components/parts/part-fact';
import { PartsHidden } from '../../components/parts/parts-hidden';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text, TextInput } from '../../components/text';
import {
  BODY_SPOTS,
  DEFAULT_EXILE_ICON,
  DEFAULT_PART_ICON,
  PART_QUESTIONS,
  PART_ROLES,
  SENSATIONS,
} from '../../data/parts-guide';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useBehaviorStore } from '../../store/behavior-store';
import { usePartsStore } from '../../store/parts-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import type { PartRole } from '../../types/part';
import { Colors } from '../../utils/colors';
import { StackBehaviorPickerModal } from '../behavior-screen/components/stack-behavior-picker-modal';

const ROLES: readonly PartRole[] = ['manager', 'firefighter', 'exile', 'unknown'];
const NOBODY = 'Nobody yet';
const NEW_EXILE = 'Someone new';

/** Everything about a part, to change by hand. */
export function PartFormScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { partId } = useRoute<RouteProp<RootStackParamList, 'PartForm'>>().params;
  const hidden = useSettingsStore(state => state.hidePrivate);
  const parts = usePartsStore(state => state.parts);
  const { addPart, updatePart, deletePart } = usePartsStore.getState();
  const part = parts.find(one => one.id === partId);

  const [name, setName] = useState(part?.name ?? '');
  const [icon, setIcon] = useState(part?.icon ?? '');
  const [role, setRole] = useState<PartRole>(part?.role ?? 'unknown');
  const [body, setBody] = useState(part?.body);
  const [sensations, setSensations] = useState(part?.sensations ?? []);
  const [job, setJob] = useState(part?.job ?? '');
  const [fear, setFear] = useState(part?.fear ?? '');
  const [like, setLike] = useState(part?.like ?? '');
  const [age, setAge] = useState(part?.age ?? '');
  const [guardsId, setGuardsId] = useState(part?.guardsId);
  const [newExile, setNewExile] = useState<string>();
  const [behaviorId, setBehaviorId] = useState(part?.behaviorId);
  const [picking, setPicking] = useState(false);
  const behavior = useBehaviorStore(state => state.behaviors.find(item => item.id === behaviorId));
  const leave = useDiscardGuard(
    useFormChanged([name, icon, role, body, sensations, job, fear, like, age, guardsId, newExile, behaviorId]),
  );

  if (hidden) return <PartsHidden />;
  const isExile = role === 'exile';
  const exiles = parts.filter(one => one.role === 'exile' && one.id !== partId);

  const save = () => {
    if (!part) return;
    if (!name.trim()) {
      Alert.alert('It needs a name', 'Anything that fits for now. You can change it later.');
      return;
    }
    const text = (value: string) => value.trim() || undefined;
    const exileName = newExile?.trim();
    const guards = exileName
      ? addPart({ name: exileName, icon: DEFAULT_EXILE_ICON, role: 'exile', sensations: [] })
      : guardsId;
    updatePart(part.id, {
      name: name.trim(),
      icon: icon || DEFAULT_PART_ICON,
      role,
      body,
      sensations,
      job: text(job),
      fear: text(fear),
      like: text(like),
      age: text(age),
      guardsId: isExile ? undefined : guards,
      behaviorId,
    });
    leave();
    navigation.goBack();
  };

  const remove = () => {
    if (!part) return;
    Alert.alert('Take it off the map?', `${part.name} and what it told you go away. This can’t be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          leave();
          deletePart(part.id);
          navigation.popTo('Parts');
        },
      },
    ]);
  };

  const answer = (label: string, value: string, onChangeText: (text: string) => void) => (
    <View
      key={label}
      style={styles.field}
    >
      <Text style={styles.label}>{label}</Text>
      <OwnWordsInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Not asked yet"
      />
    </View>
  );

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Edit part"
        showBalance={false}
      />
      {part ? (
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          bottomOffset={24}
        >
          <ColumnFlow gap={20}>
            <View style={styles.section}>
              <View style={styles.nameRow}>
                <EmojiPicker
                  value={icon}
                  onChangeText={setIcon}
                  nameHint={name}
                  style={[styles.icon, { borderColor: PART_ROLES[role].color }]}
                />
                <TextInput
                  style={styles.name}
                  value={name}
                  onChangeText={setName}
                  placeholder="Name"
                  placeholderTextColor={Colors.text.muted}
                  maxLength={40}
                  accessibilityLabel="Name"
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>What kind of part it is</Text>
                <ChoiceChips
                  options={ROLES.map(one => PART_ROLES[one].label)}
                  isOn={label => PART_ROLES[role].label === label}
                  onPress={label => setRole(ROLES.find(one => PART_ROLES[one].label === label) ?? 'unknown')}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>Where you feel it</Text>
                <ChoiceChips
                  options={BODY_SPOTS.map(spot => spot.label)}
                  isOn={label => BODY_SPOTS.find(spot => spot.label === label)?.id === body}
                  onPress={label => {
                    const id = BODY_SPOTS.find(spot => spot.label === label)?.id;
                    setBody(id === body ? undefined : id);
                  }}
                />
              </View>
              {isExile ? null : (
                <View style={styles.field}>
                  <Text style={styles.label}>How it feels</Text>
                  <ChoiceChips
                    options={SENSATIONS}
                    isOn={option => sensations.includes(option)}
                    onPress={option =>
                      setSensations(current =>
                        current.includes(option) ? current.filter(one => one !== option) : [...current, option],
                      )
                    }
                  />
                </View>
              )}
            </View>
            {isExile ? null : (
              <View style={styles.section}>
                {answer('What it does for you', job, setJob)}
                {answer(PART_QUESTIONS.fear.question, fear, setFear)}
                <View style={styles.field}>
                  <Text style={styles.label}>It stands guard over</Text>
                  <ChoiceChips
                    options={[NOBODY, ...exiles.map(one => one.name), NEW_EXILE]}
                    isOn={label => {
                      if (newExile != null) return label === NEW_EXILE;
                      return label === (exiles.find(one => one.id === guardsId)?.name ?? NOBODY);
                    }}
                    onPress={label => {
                      setNewExile(label === NEW_EXILE ? '' : undefined);
                      setGuardsId(exiles.find(one => one.name === label)?.id);
                    }}
                  />
                  {newExile == null ? null : (
                    <TextInput
                      style={styles.name}
                      value={newExile}
                      onChangeText={setNewExile}
                      placeholder="Name of the hurt part"
                      placeholderTextColor={Colors.text.muted}
                      maxLength={40}
                      autoFocus
                      accessibilityLabel="Name of the hurt part"
                    />
                  )}
                </View>
                {answer('What you appreciate about it', like, setLike)}
                {answer('How old it thinks you are', age, setAge)}
                <View style={styles.field}>
                  <Text style={styles.label}>A behavior it shows up in</Text>
                  {behavior ? (
                    <View style={styles.behavior}>
                      <View style={styles.fill}>
                        <PartFactRow
                          label={behavior.name}
                          icon={
                            <BehaviorIcon
                              behavior={behavior}
                              size={21}
                            />
                          }
                          onPress={() => setPicking(true)}
                        />
                      </View>
                      <Button
                        variant="ghost"
                        onPress={() => setBehaviorId(undefined)}
                      >
                        Unlink
                      </Button>
                    </View>
                  ) : (
                    <Button onPress={() => setPicking(true)}>Link a behavior</Button>
                  )}
                </View>
              </View>
            )}
          </ColumnFlow>
          <FormActions
            saveLabel="Save"
            onSave={save}
            deleteLabel="Delete part"
            onDelete={remove}
          />
        </KeyboardAwareScrollView>
      ) : (
        <Text style={styles.gone}>This part isn’t on your map any more.</Text>
      )}
      <StackBehaviorPickerModal
        visible={picking}
        excludeIds={behaviorId ? [behaviorId] : []}
        onClose={() => setPicking(false)}
        onPick={id => {
          setBehaviorId(id);
          setPicking(false);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { paddingHorizontal: 16, paddingTop: 4, gap: 24 },
  section: { gap: 20 },
  field: { gap: 8 },
  label: { color: Colors.text.light, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 58, height: 58, borderRadius: 29, borderWidth: 3 },
  name: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    height: 52,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    fontSize: 17,
  },
  behavior: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    backgroundColor: Colors.bg.card,
    paddingLeft: 14,
  },
  fill: { flex: 1, minWidth: 0 },
  gone: { color: Colors.text.light, fontSize: 15, padding: 20 },
});
