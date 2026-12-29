import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { ColumnFlow } from '../../components/column-flow';
import { CueBehaviorPicker } from '../../components/cues/cue-behavior-picker';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { CueToggle } from '../../components/cues/cue-toggle';
import { FormActions } from '../../components/form-actions';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text, TextInput } from '../../components/text';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useKeyboardHeight } from '../../hooks/use-keyboard-height';
import { useBehaviorStore } from '../../store/behavior-store';
import { useCuesStore } from '../../store/cues-store';
import { useSettingsStore } from '../../store/settings-store';
import type { CueTrigger, CueTriggerType } from '../../types/cue';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { createDefaultCueTrigger, getCueAccent, isCueTriggerComplete } from '../../utils/cue-utils';
import { requestReminderPermissions } from '../../utils/reminder-permissions';
import { canTriggerFireAutomatically } from '../../utils/reminder-utils';
import { AdditionalConditionsEditor } from './components/additional-conditions-editor';
import { TriggerEditor } from './components/trigger-editor';
import { TriggerTypeGrid } from './components/trigger-type-grid';

type CueFormRoute = NativeStackScreenProps<RootStackParamList, 'CueForm'>['route'];

export function CueFormScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const keyboardHeight = useKeyboardHeight();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<CueFormRoute>();
  const cueId = route.params?.cueId;
  const existingCue = useCuesStore(state => state.cues.find(cue => cue.id === cueId));
  const places = useCuesStore(state => state.places);
  const addCue = useCuesStore(state => state.addCue);
  const updateCue = useCuesStore(state => state.updateCue);
  const removeCue = useCuesStore(state => state.removeCue);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const defaultOptions = { placeId: places[0]?.id, behaviorId: behaviors[0]?.id };
  const [name, setName] = useState(existingCue?.name ?? '');
  const [trigger, setTrigger] = useState<CueTrigger>(
    existingCue?.trigger ?? createDefaultCueTrigger('location', defaultOptions),
  );
  const [conditions, setConditions] = useState<CueTrigger[]>(existingCue?.conditions ?? []);
  const [combiner, setCombiner] = useState<'AND' | 'OR'>(existingCue?.combiner ?? 'AND');
  const [behaviorIds, setBehaviorIds] = useState<string[]>(existingCue?.behaviorIds ?? []);
  const [push, setPush] = useState(existingCue?.notify.push ?? true);
  const leave = useDiscardGuard(useFormChanged([name.trim(), trigger, conditions, combiner, behaviorIds, push]));
  const minRadiusM = useSettingsStore(state => state.reminderRadiusM);
  const canNotify = canTriggerFireAutomatically(trigger);
  const triggerPlace = trigger.type === 'location' ? places.find(place => place.id === trigger.placeId) : undefined;
  const notifyDetail = !canNotify
    ? 'Shows as a suggestion when you log this, no notification needed.'
    : triggerPlace && minRadiusM !== triggerPlace.radiusM
      ? `The notification watches a ${minRadiusM} m area around ${triggerPlace.name} (change it under the map). Log tagging still uses ${triggerPlace.radiusM} m.`
      : trigger.type === 'location'
        ? 'Notifies you in the background, even when Recupero is closed.'
        : trigger.type === 'time' && trigger.mode === 'auto' && trigger.pattern === 'wakeup'
          ? 'Notifies you when your Fitbit sleep ends. Needs Google Health connected, and checks when you open Recupero.'
          : trigger.type === 'time' && trigger.mode === 'auto' && trigger.pattern === 'deadlockMatch'
            ? 'Notifies you after a match you play. Set your Deadlock account in Settings; it checks every couple of minutes while Recupero is open.'
            : trigger.type === 'app'
              ? 'Notifies you as soon as you open the app, even when Recupero is closed.'
              : 'Sends a notification you can tap to log.';

  const changeTriggerType = (type: CueTriggerType) => {
    setTrigger(createDefaultCueTrigger(type, defaultOptions));
  };

  const handleSave = async () => {
    if (!isCueTriggerComplete(trigger)) {
      Alert.alert('Finish the trigger', 'Choose all required trigger details before saving.');
      return;
    }
    if (conditions.some(condition => !isCueTriggerComplete(condition))) {
      Alert.alert('Finish the conditions', 'One of the extra conditions is incomplete.');
      return;
    }
    if (behaviorIds.length === 0 && !name.trim()) {
      Alert.alert('Add a message', 'Select a behaviour to suggest, or type a message to send yourself.');
      return;
    }

    const input = {
      enabled: existingCue?.enabled ?? true,
      name: name.trim() || undefined,
      trigger,
      conditions: conditions.length > 0 ? conditions : undefined,
      combiner: conditions.length > 0 ? combiner : undefined,
      behaviorIds,
      notify: { push },
    };
    if (existingCue) updateCue(existingCue.id, input);
    else addCue(input);
    leave();
    navigation.goBack();
    if (push && input.enabled && canNotify) {
      const missing = await requestReminderPermissions([trigger]);
      if (missing.length > 0) {
        Alert.alert(
          'Reminder saved',
          "It won't notify you until you allow the missing permission. You can do this from the Reminders screen.",
        );
      }
    }
  };

  const handleDelete = () => {
    if (!existingCue) return;
    Alert.alert('Delete reminder?', 'This rule will stop suggesting behaviours.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeCue(existingCue.id);
          leave();
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title={existingCue ? 'Edit reminder' : 'New reminder'}
        showBalance={false}
      />
      <ScrollView
        ref={scrollRef}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 32 + (keyboardHeight > 0 ? keyboardHeight : insets.bottom) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <ColumnFlow gap={18}>
          <View style={styles.section}>
            <CueSectionLabel>When · trigger</CueSectionLabel>
            <TriggerTypeGrid
              value={trigger.type}
              onChange={changeTriggerType}
            />
            <View style={styles.editorCard}>
              <TriggerEditor
                value={trigger}
                onChange={setTrigger}
              />
            </View>
          </View>

          <View style={styles.section}>
            <CueSectionLabel>Conditions · optional</CueSectionLabel>
            <AdditionalConditionsEditor
              conditions={conditions}
              combiner={combiner}
              onConditionsChange={setConditions}
              onCombinerChange={setCombiner}
            />
          </View>

          <View style={styles.section}>
            <CueSectionLabel>Then · suggest · optional</CueSectionLabel>
            <View style={styles.editorCard}>
              <CueBehaviorPicker
                selectedIds={behaviorIds}
                onChange={setBehaviorIds}
              />
              {behaviorIds.length === 0 && (
                <Text style={styles.notifyDetail}>
                  No behaviour selected: the reminder is just a notification with the message you type below.
                </Text>
              )}
            </View>
          </View>

          <View style={styles.section}>
            <CueSectionLabel>Details</CueSectionLabel>
            <View style={styles.editorCard}>
              <Text style={styles.fieldLabel}>
                {behaviorIds.length === 0 ? 'Notification message' : 'Reminder name · optional'}
              </Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                // The name box sits near the bottom; once the keyboard has padded the list, scroll it above the keyboard.
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250)}
                placeholder={behaviorIds.length === 0 ? 'e.g. Buy milk' : 'e.g. Evening groceries'}
                placeholderTextColor={Colors.text.faint}
              />
              <View style={styles.notifyRow}>
                <View style={styles.notifyCopy}>
                  <Text style={styles.notifyTitle}>Send push notification</Text>
                  <Text style={styles.notifyDetail}>{notifyDetail}</Text>
                </View>
                <CueToggle
                  value={canNotify && push}
                  accent={getCueAccent(trigger.type)}
                  onValueChange={setPush}
                  disabled={!canNotify}
                  accessibilityLabel="Send push notification"
                />
              </View>
            </View>
          </View>
        </ColumnFlow>
        <FormActions
          saveLabel="Save reminder"
          onSave={handleSave}
          deleteLabel="Delete reminder"
          onDelete={existingCue ? handleDelete : undefined}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { gap: 18, paddingHorizontal: 16, paddingBottom: 32 },
  section: { gap: 9 },
  editorCard: {
    gap: 12,
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    padding: 12,
  },
  fieldLabel: { color: Colors.text.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  input: {
    height: 46,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 14,
  },
  notifyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 2 },
  notifyCopy: { flex: 1, gap: 2 },
  notifyTitle: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  notifyDetail: { color: Colors.text.faint, fontSize: 11, lineHeight: 16 },
});
