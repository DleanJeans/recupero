import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPickerModal, AppRowIcon } from '../../components/app-picker-modal';
import { Button } from '../../components/button';
import { EmojiPicker } from '../../components/emoji-picker';
import { LinkPickerModal } from '../../components/link-picker-modal';
import { ScreenFrame } from '../../components/screen-frame';
import { Text, TextInput } from '../../components/text';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useBehaviorStore } from '../../store/behavior-store';
import { useGuidedRoutinesStore } from '../../store/guided-routines-store';
import type {
  GuidedGuard,
  GuidedLogStep,
  GuidedOpenStep,
  GuidedRoutineInput,
  GuidedWakeStep,
} from '../../types/guided-routine';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import {
  blankRoutine,
  clampWakeMinutes,
  DEFAULT_WAKE_MINUTES,
  quickNapTemplate,
  routinePlatform,
  WAKE_CAP_MINUTES,
} from '../../utils/guided-routine-utils';
import { CURRENT_PLATFORM } from '../../utils/guided-run';
import { FormSection } from './components/form-section';
import { GuardFields } from './components/guard-fields';
import { SwitchRow } from './components/switch-row';

const NEW_NAME_PREFIX = 'new:';
const MINUTE_STEP = 5;

const DEFAULT_WAKE: GuidedWakeStep = {
  minutes: DEFAULT_WAKE_MINUTES,
  screenOffOnly: true,
  pauseMedia: true,
  optional: false,
  on: true,
};
const DEFAULT_GUARD: GuidedGuard = { mode: 'list', apps: [], sites: [], style: 'countdown', note: '' };

/** New or edit routine: what Start does, and what it brings you back from. */
export function GuidedFormScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'GuidedRoutineForm'>>();
  const insets = useSafeAreaInsets();
  const existing = useGuidedRoutinesStore(state => state.routines.find(r => r.id === params?.routineId));
  const behaviors = useBehaviorStore(state => state.behaviors);

  const [initial] = useState<GuidedRoutineInput>(() => {
    if (existing) {
      const { id, createdAt, lastRunAt, ...input } = existing;
      return input;
    }
    return params?.template === 'quick-nap' ? quickNapTemplate() : blankRoutine();
  });

  const [name, setName] = useState(initial.name);
  const [emoji, setEmoji] = useState(initial.emoji);
  const [open, setOpen] = useState<GuidedOpenStep | undefined>(initial.open);
  const [wake, setWake] = useState<GuidedWakeStep | undefined>(initial.wake);
  const [log, setLog] = useState<GuidedLogStep | undefined>(initial.log);
  const [guard, setGuard] = useState<GuidedGuard | undefined>(initial.guard);
  const [minutesText, setMinutesText] = useState(String(initial.wake?.minutes ?? DEFAULT_WAKE_MINUTES));
  const [pickingApp, setPickingApp] = useState(false);
  const [pickingBehavior, setPickingBehavior] = useState(false);

  const dirty = useFormChanged({ name, emoji, open, wake, log, guard });
  const leave = useDiscardGuard(dirty);

  const patchWake = (patch: Partial<GuidedWakeStep>) => setWake(current => current && { ...current, ...patch });

  const setMinutes = (minutes: number) => {
    const next = clampWakeMinutes(minutes);
    setMinutesText(String(next));
    patchWake({ minutes: next });
  };

  const logName = behaviors.find(b => b.id === log?.behaviorId)?.name ?? log?.name ?? '';
  const canSave = name.trim().length > 0;

  const save = () => {
    const draft: GuidedRoutineInput = {
      name: name.trim(),
      emoji: emoji || '▶️',
      open,
      wake,
      log: log && logName.trim() ? { ...log, name: logName.trim() } : undefined,
      guard,
      platform: existing?.platform,
    };
    const input = { ...draft, platform: routinePlatform(draft, CURRENT_PLATFORM) };
    const store = useGuidedRoutinesStore.getState();
    leave();
    if (existing) {
      store.updateRoutine(existing.id, input);
      navigation.goBack();
    } else {
      const routineId = store.addRoutine(input);
      navigation.replace('GuidedRoutine', { routineId });
    }
  };

  const remove = () => {
    if (!existing) return;
    Alert.alert('Delete routine?', `Remove "${existing.name}". Logs it made stay.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          leave();
          useGuidedRoutinesStore.getState().removeRoutine(existing.id);
          navigation.popTo('Guided');
        },
      },
    ]);
  };

  return (
    <ScreenFrame
      title={existing ? 'Edit routine' : 'New routine'}
      onClose={navigation.goBack}
    >
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        <View style={styles.nameRow}>
          <EmojiPicker
            value={emoji}
            onChangeText={setEmoji}
            nameHint={name}
          />
          <TextInput
            style={[styles.input, styles.flex]}
            value={name}
            onChangeText={setName}
            placeholder="Name, like Quick nap"
            placeholderTextColor={Colors.text.faint}
          />
        </View>

        <Text style={styles.heading}>When I press Start</Text>

        <FormSection title="Open an app">
          <View style={styles.nameRow}>
            <Pressable
              style={[styles.input, styles.flex, styles.pick]}
              onPress={() => setPickingApp(true)}
              accessibilityRole="button"
            >
              {open ? <AppRowIcon packageName={open.packageName} /> : null}
              <Text
                style={open ? styles.value : styles.placeholder}
                numberOfLines={1}
              >
                {open?.label ?? 'Choose an app'}
              </Text>
            </Pressable>
            {open ? (
              <Button
                variant="icon"
                onPress={() => setOpen(undefined)}
                accessibilityLabel="Open no app"
              >
                <Ionicons
                  name="close"
                  size={22}
                  color={Colors.text.muted}
                />
              </Button>
            ) : null}
          </View>
          {open ? (
            <SwitchRow
              label="Press play for me"
              value={open.pressPlay}
              onChange={pressPlay => setOpen({ ...open, pressPlay })}
            />
          ) : null}
        </FormSection>

        <FormSection
          title="Wake me after"
          on={!!wake}
          onToggle={on => setWake(on ? { ...DEFAULT_WAKE, minutes: clampWakeMinutes(Number(minutesText)) } : undefined)}
        >
          {wake ? (
            <>
              <View style={styles.stepper}>
                <Button
                  onPress={() => setMinutes(wake.minutes - MINUTE_STEP)}
                  accessibilityLabel="Fewer minutes"
                >
                  −
                </Button>
                <TextInput
                  style={[styles.input, styles.minutes]}
                  value={minutesText}
                  onChangeText={text => {
                    const digits = text.replace(/\D/g, '');
                    setMinutesText(digits);
                    if (digits) patchWake({ minutes: clampWakeMinutes(Number(digits)) });
                  }}
                  onBlur={() => setMinutes(wake.minutes)}
                  keyboardType="number-pad"
                  accessibilityLabel="Minutes"
                />
                <Text style={styles.value}>min</Text>
                <Button
                  onPress={() => setMinutes(wake.minutes + MINUTE_STEP)}
                  accessibilityLabel="More minutes"
                >
                  +
                </Button>
              </View>
              <SwitchRow
                label="Count only while the screen is off"
                hint="Turning the screen on starts the count again."
                value={wake.screenOffOnly}
                onChange={screenOffOnly => patchWake({ screenOffOnly })}
              />
              {wake.screenOffOnly ? (
                <>
                  <SwitchRow
                    label="Wake me 1 hour after Start, whatever happens"
                    value={!!wake.capMinutes}
                    onChange={on => patchWake({ capMinutes: on ? WAKE_CAP_MINUTES : undefined })}
                  />
                  <SwitchRow
                    label="Dim clock button on the floating timer"
                    hint="A black screen with a faint countdown. It counts as screen off."
                    value={wake.dimClock !== false}
                    onChange={dimClock => patchWake({ dimClock })}
                  />
                </>
              ) : null}
              <SwitchRow
                label="Pause the audio then"
                value={wake.pauseMedia}
                onChange={pauseMedia => patchWake({ pauseMedia })}
              />
              <SwitchRow
                label="Optional: switch it on Start"
                value={wake.optional}
                onChange={optional => patchWake({ optional })}
              />
            </>
          ) : null}
        </FormSection>

        <FormSection
          title="Log it"
          on={!!log}
          onToggle={on => setLog(on ? { name: name.trim(), optional: false, on: true } : undefined)}
        >
          {log ? (
            <>
              <Pressable
                style={[styles.input, styles.pick]}
                onPress={() => setPickingBehavior(true)}
                accessibilityRole="button"
              >
                <Text
                  style={logName ? styles.value : styles.placeholder}
                  numberOfLines={1}
                >
                  {logName ? `As ${logName}` : 'Choose a behavior'}
                </Text>
              </Pressable>
              <SwitchRow
                label="Optional: switch it on Start"
                value={log.optional}
                onChange={optional => setLog({ ...log, optional })}
              />
            </>
          ) : null}
        </FormSection>

        <FormSection
          title="Bring me back"
          on={!!guard}
          onToggle={on => setGuard(on ? DEFAULT_GUARD : undefined)}
        >
          {guard ? (
            <GuardFields
              guard={guard}
              onChange={setGuard}
            />
          ) : null}
        </FormSection>

        {existing ? (
          <Button
            variant="ghost"
            onPress={remove}
          >
            Delete routine
          </Button>
        ) : null}
      </KeyboardAwareScrollView>

      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        <Button
          variant="primary"
          onPress={save}
          disabled={!canSave}
        >
          Save
        </Button>
      </View>

      <AppPickerModal
        visible={pickingApp}
        onClose={() => setPickingApp(false)}
        onPick={app => {
          setPickingApp(false);
          setOpen({ packageName: app.packageName, label: app.label, pressPlay: open?.pressPlay ?? true });
        }}
      />
      {pickingBehavior && log ? (
        <LinkPickerModal
          placeholder="Search behaviors"
          emptyText="No behaviors yet"
          items={behaviors.map(b => ({ id: b.id, label: b.name, icon: b.icon }))}
          fallbackIcon="•"
          selectedId={log.behaviorId}
          onClose={() => setPickingBehavior(false)}
          onCreate={created => `${NEW_NAME_PREFIX}${created}`}
          onPick={id => {
            setPickingBehavior(false);
            setLog(
              id.startsWith(NEW_NAME_PREFIX)
                ? { ...log, name: id.slice(NEW_NAME_PREFIX.length), behaviorId: undefined }
                : { ...log, name: behaviors.find(b => b.id === id)?.name ?? '', behaviorId: id },
            );
          }}
        />
      ) : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1, minWidth: 0 },
  heading: { color: Colors.text.light, fontSize: 13, marginTop: 4 },
  input: {
    minHeight: 44,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.elevated,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { flexShrink: 1, color: Colors.text.primary, fontSize: 15 },
  placeholder: { color: Colors.text.muted, fontSize: 15 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  minutes: { width: 72, textAlign: 'center', fontSize: 20, fontWeight: '700' },
  footer: { padding: 12, width: '100%', maxWidth: 560, alignSelf: 'center' },
});
