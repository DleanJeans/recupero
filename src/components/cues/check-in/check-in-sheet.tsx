import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsWide } from '../../../hooks/use-wide-layout';
import { BodySensationGrid } from '../../../screens/body-log-screen/components/body-sensation-grid';
import { BodyStartTime } from '../../../screens/body-log-screen/components/body-start-time';
import { MoodGrid } from '../../../screens/mood-log-screen/components/mood-grid';
import type { BodySensationId, MoodId } from '../../../types/cue';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { WIDE_DIALOG_MAX } from '../../../utils/wide-layout-utils';
import { Text } from '../../text';

export type CheckInSheetKind = 'mood' | 'body';

interface CheckInSheetProps {
  kind: CheckInSheetKind;
  /** XP the log earns, shown as a hint. */
  xp: number;
  onLogMoods: (moods: MoodId[]) => void;
  onLogSensations: (sensations: BodySensationId[], ts?: number) => void;
  onClose: () => void;
}

/** Bottom sheet with the mood or body grid: tap one or several tiles, then Log. No text input, so no keyboard docking. */
export function CheckInSheet({ kind, xp, onLogMoods, onLogSensations, onClose }: CheckInSheetProps) {
  const [moods, setMoods] = useState<MoodId[]>([]);
  const [sensations, setSensations] = useState<BodySensationId[]>([]);
  const [startTs, setStartTs] = useState(() => Date.now());
  const [startEdited, setStartEdited] = useState(false);
  const toggle = <T extends string>(list: T[], item: T) =>
    list.includes(item) ? list.filter(entry => entry !== item) : [...list, item];
  const count = kind === 'mood' ? moods.length : sensations.length;
  const submit = () => {
    if (kind === 'mood') onLogMoods(moods);
    else onLogSensations(sensations, startEdited ? startTs : undefined);
  };
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const wide = useIsWide();
  const openFullScreen = () => {
    onClose();
    navigation.navigate(kind === 'mood' ? 'MoodLog' : 'BodyLog');
  };

  const sheetContent = (
    <View style={[styles.sheet, wide ? styles.sheetWide : { paddingBottom: 18 + insets.bottom }]}>
      {!wide && <View style={styles.grabber} />}
      <Text style={styles.title}>
        {kind === 'mood' ? 'How do you feel right now?' : 'What does your body say?'}{' '}
        <Text style={styles.hint}>Pick all that apply</Text>
      </Text>
      {kind === 'mood' ? (
        <MoodGrid
          selectedMany={moods}
          onSelect={mood => setMoods(list => toggle(list, mood))}
        />
      ) : (
        <BodySensationGrid
          selectedMany={sensations}
          onSelect={sensation => setSensations(list => toggle(list, sensation))}
        />
      )}
      {kind === 'body' && sensations.length > 0 && (
        <BodyStartTime
          ts={startTs}
          onChange={ts => {
            setStartTs(ts);
            setStartEdited(true);
          }}
        />
      )}
      <View style={styles.footer}>
        <Pressable
          onPress={openFullScreen}
          hitSlop={8}
          accessibilityRole="button"
        >
          <Text
            style={styles.link}
            numberOfLines={1}
          >
            Add a note or see suggestions ›
          </Text>
        </Pressable>
        <Pressable
          onPress={submit}
          disabled={count === 0}
          style={[styles.logButton, count === 0 && styles.logButtonOff]}
          accessibilityRole="button"
          accessibilityLabel="Log selected"
        >
          <Text
            style={styles.logText}
            numberOfLines={1}
          >
            {count === 0 ? 'Pick any' : `Log ${count}${xp > 0 ? ` · +${xp} XP` : ''}`}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <Modal
      visible
      transparent
      animationType={wide ? 'fade' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Pressable
        style={wide ? styles.backdropWide : styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      {wide ? (
        // Wide and landscape windows: a centred dialog instead of a full-width bottom sheet
        <View
          style={styles.wideWrap}
          pointerEvents="box-none"
        >
          {sheetContent}
        </View>
      ) : (
        sheetContent
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000a' },
  backdropWide: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#000a' },
  wideWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheetWide: {
    width: '100%',
    maxWidth: WIDE_DIALOG_MAX,
    borderRadius: 20,
    borderWidth: 1,
    paddingTop: 16,
    paddingBottom: 16,
  },
  sheet: {
    backgroundColor: Colors.bg.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 12,
  },
  grabber: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.border.light },
  hint: { color: Colors.text.muted, fontSize: 12, fontWeight: '400' },
  title: { color: Colors.text.primary, fontSize: 16, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  link: { flexShrink: 1, color: Colors.text.muted, fontSize: 12 },
  logButton: {
    flexShrink: 0,
    minWidth: 96,
    alignItems: 'center',
    backgroundColor: Colors.cooldown.yellow,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  logButtonOff: { backgroundColor: Colors.bg.card, borderWidth: 1, borderColor: Colors.border.default },
  logText: { color: '#1a1a1a', fontSize: 13, fontWeight: '700' },
});
