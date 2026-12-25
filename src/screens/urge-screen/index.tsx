import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BehaviorIcon } from '../../components/behavior-icon';
import { ColumnFlow } from '../../components/column-flow';
import { DoInsteadChips } from '../../components/cravings/do-instead-chips';
import { URGE_HISTORY_COLORS, UrgeLevelChart } from '../../components/cravings/urge-level-chart';
import { UrgeRateLearning } from '../../components/cravings/urge-rate-learning';
import { URGE_TONE_COLORS } from '../../components/cravings/urge-row';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { NeedAmountDialog } from '../../components/needs/need-amount-dialog';
import { NeedsPanel } from '../../components/needs/needs-panel';
import { ScreenFrame } from '../../components/screen-frame';
import { StripedProgressBar } from '../../components/striped-progress-bar';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useCopingUrges } from '../../hooks/use-coping-urges';
import { useNeedLevels } from '../../hooks/use-need-levels';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useBehaviorStore } from '../../store/behavior-store';
import { useCravingsStore } from '../../store/cravings-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { NEED_INFO } from '../../utils/need-utils';
import { formatCompactDate, formatElapsedNumeric, formatTime } from '../../utils/time-utils';
import {
  formatBuildTime,
  formatCrossesAt,
  getDoInsteadBehaviors,
  getUrgeHistory,
  getUrgeTone,
  URGE_CHECK_INS,
  type UrgeHistoryKind,
} from '../../utils/urge-utils';

const LINES = [50, 60, 70, 80, 90];
const DROPS = [20, 40, 60, 100];
const HISTORY_PAGE = 8;
const TONE_LABELS = { past: 'Past your line', near: 'Near your line', calm: 'Calm' } as const;
const HISTORY_LABELS: Record<UrgeHistoryKind, string> = {
  checkIn: 'You checked in',
  rodeOut: 'Rode it out',
  did: 'Gave in',
};

/** Screen for one coping urge: its level, a one-tap check-in, Ride it out, history and how fast it builds. */
export function UrgeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { behaviorId } = useRoute<RouteProp<RootStackParamList, 'Urge'>>().params;
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const { items, now } = useCopingUrges();
  const behaviors = useBehaviorStore(state => state.behaviors);
  const cravings = useCravingsStore(state => state.cravings);
  const checkIns = useCravingsStore(state => state.urgeCheckIns);
  const checkInUrge = useCravingsStore(state => state.checkInUrge);
  const removeUrgeCheckIn = useCravingsStore(state => state.removeUrgeCheckIn);
  const updateUrge = useCravingsStore(state => state.updateUrge);
  const removeUrge = useCravingsStore(state => state.removeUrge);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const { needs } = useNeedLevels();
  const [customOpen, setCustomOpen] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(HISTORY_PAGE);

  const item = items.find(entry => entry.urge.behaviorId === behaviorId);
  const history = useMemo(
    () => (item ? getUrgeHistory(item.urge, item.behavior.logs, cravings, checkIns, historyLimit + 1) : []),
    [item, cravings, checkIns, historyLimit],
  );
  const urgeIds = useMemo(() => new Set(items.map(entry => entry.urge.behaviorId)), [items]);
  const copesNeed = item?.urge.copesFor ? needs.find(need => need.id === item.urge.copesFor) : undefined;
  const instead = useMemo(
    () =>
      copesNeed ? getDoInsteadBehaviors(copesNeed.config, copesNeed.source, behaviors, urgeIds, hidePrivate, now) : [],
    [behaviors, copesNeed, hidePrivate, now, urgeIds],
  );

  const close = () => navigation.goBack();
  if (!item) return null;

  const { urge, behavior, state } = item;
  const tone = getUrgeTone(state.level, urge.line);
  const color = URGE_TONE_COLORS[tone];
  const name = hidePrivate && behavior.private ? 'Private' : behavior.name;
  const update = (patch: Parameters<typeof updateUrge>[1]) => updateUrge(behaviorId, patch);
  const checkIn = (level: number) => {
    checkInUrge(behaviorId, level);
    close();
  };
  const summary = [
    state.crossesLineAt == null
      ? 'Past your line'
      : `Hits your line ${formatCrossesAt(state.crossesLineAt, now, ts => formatTime(ts))}`,
    `builds 0 to 100% in ~${formatBuildTime(state.fullInHours)}`,
    state.learnedFrom > 0
      ? `learned from ${state.learnedFrom} check-in${state.learnedFrom === 1 ? '' : 's'}`
      : state.startSource === 'gaps'
        ? 'from your give-in gaps'
        : state.startSource === 'manual'
          ? 'set by you'
          : 'default',
  ].join(' · ');

  return (
    <ScreenFrame
      onClose={close}
      headerContent={
        <>
          <BehaviorIcon
            behavior={behavior}
            size={24}
          />
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {name}
          </Text>
        </>
      }
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          wideContentStyle(wide, undefined, landscape),
          { paddingBottom: styles.content.paddingBottom + insets.bottom },
        ]}
      >
        <ColumnFlow gap={10}>
          <View style={styles.section}>
            <View style={styles.hero}>
              <View style={styles.bigRow}>
                <Text
                  style={[styles.bigPct, { color }]}
                  numberOfLines={1}
                >
                  {Math.round(state.level)}%
                </Text>
                <Text
                  style={[styles.tone, { color }]}
                  numberOfLines={1}
                >
                  {TONE_LABELS[tone]}
                </Text>
              </View>
              <View style={styles.track}>
                <StripedProgressBar
                  ratio={state.level / 100}
                  color={color}
                  direction={1}
                  height={14}
                  motionEnabled={tone === 'past'}
                />
                <View style={[styles.tick, { left: `${urge.line}%` }]} />
              </View>
              <Text style={styles.summary}>{summary}</Text>
            </View>

            <View style={styles.actions}>
              <Pressable
                style={({ pressed }) => [styles.rideButton, pressed && styles.pressed]}
                onPress={() => navigation.navigate('RideItOut', { behaviorId })}
                accessibilityRole="button"
                accessibilityLabel={`Ride out a craving for ${name}`}
              >
                <Ionicons
                  name="stopwatch-outline"
                  size={20}
                  color="#fecaca"
                />
                <Text
                  style={styles.rideText}
                  numberOfLines={1}
                >
                  Ride it out
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.gaveButton, pressed && styles.pressed]}
                onPress={() => navigation.navigate('BehaviorLog', { behaviorId, initialMode: 'log' })}
                accessibilityRole="button"
                accessibilityLabel={`Log ${name}`}
              >
                <Text
                  style={styles.gaveText}
                  numberOfLines={1}
                >
                  I gave in
                </Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.section}>
            <CueSectionLabel>How strong is the urge?</CueSectionLabel>
            <View style={styles.grid}>
              {URGE_CHECK_INS.map(choice => (
                <Pressable
                  key={choice.label}
                  style={({ pressed }) => [styles.checkIn, pressed && styles.pressed]}
                  onPress={() => checkIn(choice.level)}
                  accessibilityRole="button"
                  accessibilityLabel={`${choice.label}, ${choice.level}%`}
                >
                  <Text
                    style={styles.checkInLabel}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {choice.label}
                  </Text>
                  <Text
                    style={styles.checkInLevel}
                    numberOfLines={1}
                  >
                    {choice.level}%
                  </Text>
                </Pressable>
              ))}
              <Pressable
                style={({ pressed }) => [styles.checkIn, pressed && styles.pressed]}
                onPress={() => setCustomOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Enter a custom level"
              >
                <Ionicons
                  name="create-outline"
                  size={16}
                  color={Colors.text.muted}
                />
                <Text
                  style={styles.checkInLevel}
                  numberOfLines={1}
                >
                  Custom
                </Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.section}>
            <CueSectionLabel>Last 3 days</CueSectionLabel>
            <UrgeLevelChart
              item={item}
              now={now}
            />
          </View>

          {copesNeed ? (
            <View style={styles.section}>
              <CueSectionLabel>Copes for {NEED_INFO[copesNeed.id]?.label}</CueSectionLabel>
              <View style={styles.card}>
                <NeedsPanel onlyIds={[copesNeed.id]} />
                <DoInsteadChips
                  behaviors={instead}
                  onDo={id => navigation.navigate('BehaviorLog', { behaviorId: id, initialMode: 'log' })}
                />
              </View>
            </View>
          ) : null}

          {history.length > 0 ? (
            <View style={styles.section}>
              <CueSectionLabel>Recent</CueSectionLabel>
              <View style={styles.card}>
                {history.slice(0, historyLimit).map(entry => (
                  <View
                    key={entry.key}
                    style={styles.historyRow}
                  >
                    <Text
                      style={styles.historyName}
                      numberOfLines={1}
                    >
                      {HISTORY_LABELS[entry.kind]}
                    </Text>
                    <Text
                      style={[styles.historyAmount, { color: URGE_HISTORY_COLORS[entry.kind] }]}
                      numberOfLines={1}
                    >
                      {entry.kind === 'checkIn'
                        ? `${entry.level}%`
                        : entry.kind === 'rodeOut'
                          ? `−${entry.level}%`
                          : '0%'}
                    </Text>
                    <Text
                      style={styles.historyTime}
                      numberOfLines={1}
                    >
                      {now - entry.ts < 24 * 3_600_000
                        ? formatElapsedNumeric(entry.ts, now)
                        : `${formatCompactDate(entry.ts)} ${formatTime(entry.ts)}`}
                    </Text>
                    {entry.checkInId ? (
                      <Pressable
                        onPress={() => removeUrgeCheckIn(entry.checkInId ?? '')}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Remove check-in"
                      >
                        <Ionicons
                          name="close"
                          size={16}
                          color={Colors.text.faint}
                        />
                      </Pressable>
                    ) : (
                      <View style={styles.closeSpacer} />
                    )}
                  </View>
                ))}
                {history.length > historyLimit ? (
                  <Pressable
                    onPress={() => setHistoryLimit(limit => limit + HISTORY_PAGE)}
                    hitSlop={8}
                    accessibilityRole="button"
                  >
                    <Text style={styles.showMore}>Show more</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          <UrgeRateLearning item={item} />

          <View style={styles.section}>
            <CueSectionLabel>Your line</CueSectionLabel>
            <View style={styles.chips}>
              {LINES.map(line => (
                <Chip
                  key={line}
                  label={`${line}%`}
                  active={urge.line === line}
                  onPress={() => update({ line })}
                />
              ))}
            </View>
          </View>
          <View style={styles.section}>
            <CueSectionLabel>Riding it out lowers it by</CueSectionLabel>
            <View style={styles.chips}>
              {DROPS.map(drop => (
                <Chip
                  key={drop}
                  label={drop === 100 ? 'All' : `${drop}%`}
                  active={urge.resistDrop === drop}
                  onPress={() => update({ resistDrop: drop })}
                />
              ))}
            </View>
          </View>
          <View style={styles.section}>
            <CueSectionLabel>Copes for</CueSectionLabel>
            <View style={styles.chips}>
              <Chip
                label="None"
                active={urge.copesFor == null}
                onPress={() => update({ copesFor: undefined })}
              />
              {needs.map(need => {
                const info = NEED_INFO[need.id];
                if (!info) return null;
                return (
                  <Chip
                    key={need.id}
                    label={`${info.emoji} ${info.label}`}
                    active={urge.copesFor === need.id}
                    onPress={() => update({ copesFor: need.id })}
                  />
                );
              })}
            </View>
          </View>
        </ColumnFlow>

        <Pressable
          style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
          onPress={() => {
            removeUrge(behaviorId);
            close();
          }}
          accessibilityRole="button"
        >
          <Text
            style={styles.removeText}
            numberOfLines={1}
          >
            Remove from Urges
          </Text>
        </Pressable>
      </ScrollView>
      {customOpen ? (
        <NeedAmountDialog
          title="How strong is the urge?"
          hint={`Type how strong the urge for ${name} is right now, 0-100.`}
          min={0}
          max={100}
          initial={state.level}
          onSubmit={value => {
            setCustomOpen(false);
            checkIn(value);
          }}
          onClose={() => setCustomOpen(false)}
        />
      ) : null}
    </ScreenFrame>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
    >
      <Text
        style={[styles.chipText, active && styles.chipTextActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  title: { flex: 1, color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
  content: { padding: 16, paddingBottom: 32, gap: 10 },
  section: { gap: 10 },
  hero: { gap: 8 },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  bigPct: { flexShrink: 0, fontSize: 40, fontWeight: '700' },
  tone: { flexShrink: 1, fontSize: 14, fontWeight: '600' },
  track: { height: 14, borderRadius: 7, overflow: 'hidden' },
  tick: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.4)' },
  summary: { color: Colors.text.muted, fontSize: 12.5, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 8 },
  rideButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: '#7f1d1d',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  rideText: { color: '#fecaca', fontSize: 16, fontWeight: '700' },
  gaveButton: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaveText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  checkIn: {
    width: '23.5%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  checkInLabel: { color: Colors.text.primary, fontSize: 13, fontWeight: '600' },
  checkInLevel: { color: Colors.text.muted, fontSize: 11.5 },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7 },
  historyName: { flex: 1, color: Colors.text.primary, fontSize: 13 },
  historyAmount: { flexShrink: 0, minWidth: 40, textAlign: 'right', fontSize: 13, fontWeight: '700' },
  historyTime: { flexShrink: 0, color: Colors.text.faint, fontSize: 12 },
  showMore: { color: Colors.text.muted, fontSize: 13, fontWeight: '600', paddingVertical: 4 },
  closeSpacer: { width: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: Colors.bg.input,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  chipActive: { backgroundColor: '#3a2a12', borderColor: Colors.type.neutral },
  chipText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: Colors.type.neutral },
  remove: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 4 },
  removeText: { color: Colors.type.undesirable, fontSize: 13, fontWeight: '700' },
  pressed: { opacity: 0.7 },
});
