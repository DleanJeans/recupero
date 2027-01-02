import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { PartsHidden } from '../../components/parts/parts-hidden';
import { SafeAreaView } from '../../components/safe-area-view';
import { MEET_STEPS } from '../../data/parts-guide';
import { useDiscardGuard } from '../../hooks/use-discard-guard';
import { useMeasuredSize } from '../../hooks/use-measured-size';
import { usePartsStore } from '../../store/parts-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import type { PartDraft } from '../../types/part';
import { Colors } from '../../utils/colors';
import { toDateString } from '../../utils/date-utils';
import { getBlockingPart, isDraftStepAnswered } from '../../utils/part-utils';
import { requestNotificationPermission } from '../../utils/reminder-notifications';
import { BlockedAnswers } from './components/blocked-answers';
import { CalmPage } from './components/calm-page';
import { MeetAnswers } from './components/meet-answers';
import { MeetHeader } from './components/meet-header';
import { MeetQuestion } from './components/meet-question';
import { PauseSheet } from './components/pause-sheet';

/** Shorter than this and wide, the question sits beside its answers. */
const SHORT_HEIGHT = 480;
const FOOTER_ROOM = 90;

const SKIP_LABELS: Partial<Record<(typeof MEET_STEPS)[number], string>> = {
  settle: 'Nothing yet',
  body: 'Not sure',
  job: 'Not sure',
  fear: 'Not sure',
};

/**
 * Meeting a part, one question at a time. Every answer is saved as it is given, so it can be left anywhere and carried
 * on from the map.
 */
export function PartMeetScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { draftId } = useRoute<RouteProp<RootStackParamList, 'PartMeet'>>().params;
  const hidden = useSettingsStore(state => state.hidePrivate);
  const draft = usePartsStore(state => state.drafts.find(one => one.id === draftId));
  const updateDraft = usePartsStore(state => state.updateDraft);
  const [{ width, height }, onLayout] = useMeasuredSize();
  const [paused, setPaused] = useState(false);
  const [calm, setCalm] = useState(false);
  const finished = useRef(false);

  const change = (values: Partial<PartDraft>) => updateDraft(draftId, values);
  const first = draft == null || (draft.step === 0 && !draft.blocked);
  const goBack = () => {
    if (!draft) return;
    if (draft.blocked) change({ blocked: false });
    else change({ step: draft.step - 1 });
  };
  // Back goes to the question before; on the first one it leaves
  const leave = useDiscardGuard(false, first || calm || hidden ? undefined : goBack);
  const close = () => {
    leave();
    navigation.popTo('Parts', undefined, { merge: true });
  };

  // An address of a meeting that is over
  const missing = draft == null;
  useEffect(() => {
    if (missing && !finished.current) navigation.replace('Parts');
  }, [missing, navigation]);

  if (hidden) return <PartsHidden />;
  if (calm) return <CalmPage onClose={close} />;
  if (!draft) return <View style={styles.container} />;

  const step = MEET_STEPS[draft.step];
  const answered = isDraftStepAnswered(draft);
  const short = width > height && height < SHORT_HEIGHT;

  const finish = () => {
    finished.current = true;
    if (draft.visitDays > 0 && Platform.OS !== 'web') requestNotificationPermission().catch(() => undefined);
    const today = toDateString(new Date(), useSettingsStore.getState().dayCutoffHour);
    leave();
    const partId = usePartsStore.getState().finishMeeting(draftId, today);
    navigation.popTo('Parts', { partId, isNew: true });
  };
  const next = () => {
    if (step === 'name') finish();
    else if (step === 'toward' && getBlockingPart(draft.toward)) change({ blocked: true });
    else change({ step: draft.step + 1 });
  };

  const question = <MeetQuestion draft={draft} />;
  const answers = draft.blocked ? (
    <BlockedAnswers
      toward={draft.toward}
      onSpace={() => change({ blocked: false, toward: '' })}
      onMeetIt={() => navigation.setParams({ draftId: usePartsStore.getState().meetBlockingPart(draftId) })}
      onStop={() => {
        change({ blocked: false });
        close();
      }}
    />
  ) : (
    <MeetAnswers
      draft={draft}
      short={short}
      onChange={change}
    />
  );
  const skip = SKIP_LABELS[step];
  const nextLabel =
    step === 'settle' ? 'I notice something' : step === 'name' ? (draft.partId ? 'Save' : 'Put it on my map') : 'Next';

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <MeetHeader
        step={draft.step}
        closes={first}
        onBack={first ? close : goBack}
        onPause={() => setPaused(true)}
      />
      <View
        style={styles.fill}
        onLayout={onLayout}
      >
        {width === 0 ? null : short ? (
          <View style={styles.beside}>
            <View style={styles.half}>
              <ScrollView showsVerticalScrollIndicator={false}>{question}</ScrollView>
            </View>
            <View style={styles.half}>
              <KeyboardAwareScrollView
                key={`${draftId}-${draft.step}-${draft.blocked}`}
                contentContainerStyle={styles.besideAnswers}
                keyboardShouldPersistTaps="handled"
                bottomOffset={FOOTER_ROOM}
              >
                {answers}
              </KeyboardAwareScrollView>
            </View>
          </View>
        ) : (
          <KeyboardAwareScrollView
            key={`${draftId}-${draft.step}-${draft.blocked}`}
            style={styles.fill}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            bottomOffset={FOOTER_ROOM}
          >
            {question}
            {answers}
          </KeyboardAwareScrollView>
        )}
      </View>
      {draft.blocked ? (
        <View style={{ height: insets.bottom }} />
      ) : (
        <KeyboardStickyView offset={{ opened: insets.bottom }}>
          <View style={[styles.foot, short && styles.footShort, { paddingBottom: (short ? 8 : 12) + insets.bottom }]}>
            {skip ? (
              <Button
                style={styles.skip}
                onPress={() => change({ step: draft.step + 1 })}
              >
                {skip}
              </Button>
            ) : null}
            <Button
              variant="primary"
              style={[short ? styles.nextShort : styles.next, !answered && styles.off]}
              disabled={!answered}
              onPress={next}
            >
              {nextLabel}
            </Button>
          </View>
        </KeyboardStickyView>
      )}
      {paused ? (
        <PauseSheet
          onKeepGoing={() => setPaused(false)}
          onStop={close}
          onTooMuch={() => {
            setPaused(false);
            setCalm(true);
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  fill: { flex: 1, minHeight: 0, minWidth: 0 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 20, paddingTop: 8, gap: 16 },
  beside: { flex: 1, flexDirection: 'row', gap: 28, paddingHorizontal: 20 },
  half: { flex: 1, flexBasis: 0, minWidth: 0 },
  besideAnswers: { paddingBottom: 12 },
  foot: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: Colors.bg.primary,
  },
  footShort: { maxWidth: '100%', justifyContent: 'flex-end', paddingTop: 6 },
  skip: { minWidth: 110 },
  next: { flex: 1 },
  nextShort: { width: 300 },
  off: { opacity: 0.4 },
});
