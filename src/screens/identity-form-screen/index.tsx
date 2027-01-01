import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import type { IdentityVoter } from '../../types/identity';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  cleanIdentityText,
  DEFAULT_IDENTITY_ICON,
  getDefaultVoteMode,
  IDENTITY_COLORS,
  IDENTITY_PREFIX,
  IDENTITY_STARTERS,
} from '../../utils/identity-utils';
import { StackBehaviorPickerModal } from '../behavior-screen/components/stack-behavior-picker-modal';
import { VoterRow } from './components/voter-row';

type IdentityFormRoute = NativeStackScreenProps<RootStackParamList, 'IdentityForm'>['route'];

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
  const [text, setText] = useState(existing?.text ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? DEFAULT_IDENTITY_ICON);
  const [color, setColor] = useState(existing?.color ?? IDENTITY_COLORS[count % IDENTITY_COLORS.length]);
  const [voters, setVoters] = useState<IdentityVoter[]>(existing?.voters ?? []);
  const [picking, setPicking] = useState(false);
  const { stats } = useVotesOf(voters);
  const leave = useDiscardGuard(useFormChanged([text.trim(), icon, color, voters]));

  const handleSave = () => {
    const input = { text: cleanIdentityText(text), icon: icon || DEFAULT_IDENTITY_ICON, color, voters };
    if (!input.text) {
      Alert.alert('Finish the sentence', `${IDENTITY_PREFIX}… who takes care of my body, for example.`);
      return;
    }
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

  const addVoters = (ids: string[]) => {
    setPicking(false);
    setVoters(current => [
      ...current,
      ...ids.flatMap(id => {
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
            <IdentityCard
              identity={{ text: text.trim(), icon, color }}
              stats={stats}
            />
            <View style={styles.sentence}>
              <EmojiPicker
                value={icon}
                onChangeText={setIcon}
                nameHint={text}
                style={styles.icon}
              />
              <View style={styles.inputColumn}>
                <Text style={styles.prefix}>{IDENTITY_PREFIX}</Text>
                <TextInput
                  style={styles.input}
                  value={text}
                  onChangeText={setText}
                  placeholder="who…"
                  placeholderTextColor={Colors.text.faint}
                  maxLength={60}
                  autoCapitalize="none"
                  accessibilityLabel={`${IDENTITY_PREFIX}…`}
                />
              </View>
            </View>
            {text.trim() === '' && (
              <View style={styles.starters}>
                {IDENTITY_STARTERS.map(starter => (
                  <Pressable
                    key={starter}
                    style={({ pressed }) => [styles.starter, pressed && styles.pressed]}
                    onPress={() => setText(`${starter} `)}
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
            {voters.map(({ behaviorId, mode }) => {
              const behavior = behaviors.find(item => item.id === behaviorId);
              if (!behavior) return null;
              return (
                <VoterRow
                  key={behaviorId}
                  behavior={behavior}
                  mode={mode}
                  onChangeMode={next =>
                    setVoters(current =>
                      current.map(voter => (voter.behaviorId === behaviorId ? { behaviorId, mode: next } : voter)),
                    )
                  }
                  onRemove={() => setVoters(current => current.filter(voter => voter.behaviorId !== behaviorId))}
                />
              );
            })}
            <Button onPress={() => setPicking(true)}>+ Add behaviors</Button>
            <Text style={styles.hint}>Logs you already have count too.</Text>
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
        visible={picking}
        excludeIds={voters.map(({ behaviorId }) => behaviorId)}
        onClose={() => setPicking(false)}
        onPickMany={addVoters}
      />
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
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 18,
    backgroundColor: Colors.bg.input,
  },
  starterText: { color: Colors.text.secondary, fontSize: 14 },
  pressed: { opacity: 0.7 },
  colors: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  swatch: { width: 38, height: 38, borderRadius: 19, borderWidth: 3, borderColor: 'transparent' },
  swatchOn: { borderColor: Colors.text.primary },
  hint: { color: Colors.text.light, fontSize: 13, paddingHorizontal: 4 },
});
