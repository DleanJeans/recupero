import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useBehaviorIdentities } from '../hooks/use-behavior-identities';
import { useScreenUiStore } from '../store/screen-ui-store';
import { useSettingsStore } from '../store/settings-store';
import type { BehaviorEntry } from '../types/behavior';
import { getDecayBarBehavior, getOverrideXp, isDecayOverridden } from '../utils/behavior-sort-utils';
import { getBehaviorTypeColor } from '../utils/behavior-type-utils';
import { getCardBarColumns } from '../utils/card-bar-utils';
import { Colors } from '../utils/colors';
import { isCooldownActive } from '../utils/cooldown-utils';
import { toDateString } from '../utils/date-utils';
import { getRank } from '../utils/rank-utils';
import { getStarLogCountSummary, getStarProgressValue } from '../utils/star-utils';
import { getLevel, getLevelXpNumbers, MAX_RANK_LEVEL } from '../utils/xp-utils';
import { AutoFitHeaderTitle } from './auto-fit-header-title';
import { BehaviorElapsed } from './behavior-elapsed';
import { BehaviorGroupPill } from './behavior-group-pill';
import { BehaviorIcon } from './behavior-icon';
import { CategoryEmoji } from './category-emoji';
import { CooldownBar } from './cooldown-bar';
import { DecayBar } from './decay-bar';
import { IconTile } from './icon-tile';
import { BehaviorVotesLine } from './identity/behavior-votes-line';
import { PlaceLogNote, type PlaceLogNoteData } from './place-log-note';
import { RestTimerMark } from './rest-timer-mark';
import { StarProgressBar } from './star-progress-bar';
import { Text } from './text';
import { XPBar } from './xp-bar';

/** The square behind a behaviour's icon on Routines cards. Image icons fill all of it. */
const CARD_ICON_SIZE = 46;
const CARD_ICON_RADIUS = 13;
const LOST_XP_COLOR = Colors.type.undesirable;

interface Props {
  behavior: BehaviorEntry;
  showCategory?: boolean;
  /** Date string (YYYY-MM-DD) for the section this body belongs to.
   *  When provided, the target bar and votes are for that date
   *  instead of today. Defaults to today. */
  dateStr?: string;
  /** Override the displayed name (e.g. "Edit Time" instead of behavior.name). */
  titleOverride?: string;
  /** 'card' (default) = 16px title (card variant).
   *  'header' = ScreenTitle-sized (28px bold) for screen headers. */
  titleSize?: 'card' | 'header';
  motionEnabled?: boolean;
  xpMotionEnabled?: boolean;
  showCurrentHabitXpLabel?: boolean;
  now?: number;
  inlineElapsedWhenNoCooldown?: boolean;
  presentation?: 'default' | 'home-card';
  /** Place in the sorted Routines list, shown under the icon. */
  sortRank?: number;
  /** "14× here · Last: 20 reps" line while Routines is sorted by Most logged here. */
  placeNote?: PlaceLogNoteData;
}

/** Body for the home card and the BehaviorDetails/BehaviorLog headers:
 *  icon column + info section (name, XPBar, CooldownBar, DecayBar).
 *  Card and headers use the same body — the only difference is the title
 *  font size, controlled by `titleSize`. */
export const BehaviorSummary = React.memo(function BehaviorSummary({
  behavior,
  showCategory,
  dateStr,
  titleOverride,
  titleSize = 'card',
  motionEnabled = true,
  xpMotionEnabled = false,
  showCurrentHabitXpLabel = false,
  now,
  inlineElapsedWhenNoCooldown = false,
  presentation = 'default',
  sortRank,
  placeNote,
}: Props) {
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const [tick, setTick] = useState(0);
  // Read the clock only when the behaviour changes or a minute passes, so the XP below isn't worked out
  // again from every log on unrelated re-renders.
  // biome-ignore lint/correctness/useExhaustiveDependencies: tick and behavior re-read the clock
  const resolvedNow = useMemo(() => now ?? Date.now(), [now, tick, behavior]);

  // Re-render every minute so "2h ago" / CooldownBar stay current.
  useEffect(() => {
    if (now != null) return;
    const interval = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(interval);
  }, [now]);

  const isHeader = titleSize === 'header';
  const isHomeCard = presentation === 'home-card';
  // Routines Decay filter: Daily / Weekly / Monthly work out XP with that decay and hide the
  // cooldown and decay pills, which follow the behaviour's own settings.
  const decayOverride = useScreenUiStore(s => s.homeDecayOverride);
  const overridden = isHomeCard && isDecayOverridden(decayOverride);
  const { xp: effectiveXp, lostXp } = useMemo(
    () => getOverrideXp(behavior, overridden ? decayOverride : 'default', resolvedNow, dayCutoffHour),
    [behavior, dayCutoffHour, decayOverride, overridden, resolvedNow, tick],
  );
  const decayBehavior = useMemo(
    () => getDecayBarBehavior(behavior, resolvedNow, dayCutoffHour),
    [behavior, dayCutoffHour, resolvedNow, tick],
  );
  const lostXpLabel = Math.round(lostXp);
  const behaviorColor = useMemo(() => getBehaviorTypeColor(behavior.type), [behavior.type]);
  const todayStr = useMemo(
    () => toDateString(new Date(resolvedNow), dayCutoffHour),
    [dayCutoffHour, resolvedNow, tick],
  );
  const starTargetDate = dateStr ?? todayStr;
  const starLogCountSummary = useMemo(
    () => getStarLogCountSummary(behavior, starTargetDate, todayStr, dayCutoffHour),
    [behavior, dayCutoffHour, starTargetDate, todayStr],
  );

  const identities = useBehaviorIdentities(behavior);
  const showXpBar = behavior.xpEnabled || overridden;
  const level = getLevel(effectiveXp);
  const { current, required } = getLevelXpNumbers(effectiveXp);
  const barColumns = getCardBarColumns({
    rank: showXpBar ? getRank(level) : undefined,
    xpText: showXpBar
      ? level >= MAX_RANK_LEVEL
        ? `${Math.round(effectiveXp)} XP`
        : `${current}/${required}`
      : undefined,
    targetText: getStarProgressValue(behavior, starTargetDate, dayCutoffHour, identities.length > 0),
    identityCount: identities.length,
  });

  const elapsedOnly = inlineElapsedWhenNoCooldown && !isCooldownActive(behavior);
  const inlineElapsed =
    isHomeCard || elapsedOnly ? (
      <View style={styles.inlineElapsed}>
        <BehaviorElapsed
          behavior={behavior}
          now={resolvedNow}
        />
      </View>
    ) : undefined;

  return (
    <View style={[styles.body, isHomeCard && styles.cardBody]}>
      <View style={[styles.iconColumn, isHomeCard && styles.cardIconColumn]}>
        {isHomeCard ? (
          <IconTile
            value={behavior.icon}
            fallback="⏱️"
            size={CARD_ICON_SIZE}
            radius={CARD_ICON_RADIUS}
            emojiSize={26}
          />
        ) : (
          <BehaviorIcon
            behavior={behavior}
            size={isHeader ? 24 : 32}
          />
        )}
        {isHomeCard && sortRank != null && (
          <Text
            style={styles.sortRank}
            numberOfLines={1}
          >
            {sortRank}
          </Text>
        )}
        {!isHomeCard && starLogCountSummary && <Text style={styles.starLogCount}>{starLogCountSummary}</Text>}
      </View>
      <View style={[styles.info, isHomeCard && styles.cardInfo]}>
        <BehaviorTitle
          behavior={behavior}
          showCategory={showCategory}
          titleOverride={titleOverride}
          titleSize={isHeader ? 'header' : 'card'}
          presentation={presentation}
          inlineElapsed={inlineElapsed}
        />
        {showXpBar && (
          <XPBar
            xp={effectiveXp}
            label={showCurrentHabitXpLabel && behavior.xpDecay ? 'Current Habit XP' : undefined}
            animateNumbers={xpMotionEnabled}
            motionEnabled={xpMotionEnabled}
            levelWidth={isHomeCard ? barColumns.labelWidth : undefined}
            valueWidth={isHomeCard ? barColumns.valueWidth : undefined}
          />
        )}
        {isHomeCard && (
          <>
            <StarProgressBar
              behavior={behavior}
              dateStr={starTargetDate}
              todayStr={todayStr}
              labelWidth={barColumns.labelWidth}
              valueWidth={barColumns.valueWidth}
            />
            <BehaviorVotesLine
              behavior={behavior}
              dateStr={starTargetDate}
              todayStr={todayStr}
            />
          </>
        )}
        {overridden ? (
          lostXpLabel > 0 && (
            <View style={styles.cardStatusRow}>
              <View
                style={styles.lostPill}
                accessibilityLabel={`${lostXpLabel} XP lost to decay`}
              >
                <Ionicons
                  name="trending-down"
                  size={14}
                  color={LOST_XP_COLOR}
                />
                <Text
                  style={styles.lostLabel}
                  numberOfLines={1}
                >
                  −{lostXpLabel} XP
                </Text>
              </View>
            </View>
          )
        ) : isHomeCard ? (
          (isCooldownActive(behavior) || (behavior.xpEnabled && decayBehavior.xpDecay && effectiveXp > 0)) && (
            <View style={styles.cardStatusRow}>
              {isCooldownActive(behavior) && (
                <CooldownBar
                  behavior={behavior}
                  motionEnabled={motionEnabled}
                  now={resolvedNow}
                  variant="pill"
                />
              )}
              {behavior.xpEnabled && decayBehavior.xpDecay && effectiveXp > 0 && (
                <DecayBar
                  behavior={decayBehavior}
                  motionEnabled={motionEnabled}
                  now={resolvedNow}
                  variant="pill"
                />
              )}
            </View>
          )
        ) : (
          <>
            {!elapsedOnly && (
              <View style={styles.elapsedRow}>
                <CooldownBar
                  behavior={behavior}
                  motionEnabled={motionEnabled}
                  now={resolvedNow}
                />
              </View>
            )}
            {behavior.xpEnabled && behavior.xpDecay && effectiveXp > 0 && (
              <DecayBar
                behavior={behavior}
                motionEnabled={motionEnabled}
                now={resolvedNow}
              />
            )}
          </>
        )}
        {isHomeCard && placeNote && (
          <PlaceLogNote
            count={placeNote.count}
            lastValues={placeNote.lastValues}
          />
        )}
      </View>
    </View>
  );
});

interface BehaviorTitleProps {
  behavior: BehaviorEntry;
  showCategory?: boolean;
  titleOverride?: string;
  titleSize?: 'card' | 'header';
  presentation?: 'default' | 'home-card';
  /** When provided, rendered on the same line as the card-variant name. */
  inlineElapsed?: React.ReactNode;
}

function BehaviorTitle({
  behavior,
  showCategory,
  titleOverride,
  titleSize = 'card',
  presentation = 'default',
  inlineElapsed,
}: BehaviorTitleProps) {
  const name = titleOverride ?? behavior.name;
  if (titleSize === 'header') {
    return (
      <AutoFitHeaderTitle
        name={name}
        style={styles.headerTitle}
        trailing={
          showCategory ? (
            <CategoryEmoji
              behavior={behavior}
              size={22}
            />
          ) : undefined
        }
      >
        {!behavior.xpEnabled && <Text style={styles.headerLogCount}> ×{behavior.logs.length}</Text>}
      </AutoFitHeaderTitle>
    );
  }
  const nameRow = (
    <View style={[styles.nameRow, presentation === 'home-card' && styles.cardNameRow]}>
      <Text style={[styles.name, presentation === 'home-card' && styles.cardName]}>{name}</Text>
      {showCategory && <CategoryEmoji behavior={behavior} />}
      {!behavior.xpEnabled && <Text style={styles.logCount}>×{behavior.logs.length}</Text>}
      {presentation === 'home-card' && <RestTimerMark behavior={behavior} />}
      {inlineElapsed}
    </View>
  );
  if (presentation !== 'home-card') return nameRow;
  return (
    <View>
      <BehaviorGroupPill behavior={behavior} />
      {nameRow}
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardBody: {
    gap: 13,
  },
  iconColumn: {
    alignItems: 'center',
    gap: 5,
  },
  cardIconColumn: {
    width: CARD_ICON_SIZE,
    gap: 6,
  },
  info: {
    flex: 1,
  },
  cardInfo: {
    minWidth: 0,
    gap: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardNameRow: {
    minWidth: 0,
  },
  name: {
    color: Colors.text.primary,
    fontSize: 16,
    fontWeight: '600',
  },
  cardName: {
    flexShrink: 1,
    fontSize: 17,
    fontWeight: '700',
  },
  headerTitle: {
    paddingHorizontal: 0,
  },
  headerLogCount: {
    color: Colors.text.faint,
    fontSize: 16,
    fontWeight: '400',
  },
  logCount: {
    color: Colors.text.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  inlineElapsed: {
    color: Colors.text.muted,
    fontSize: 10,
    marginLeft: 'auto',
  },
  starLogCount: {
    color: Colors.text.muted,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    textAlign: 'center',
  },
  elapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  sortRank: {
    color: Colors.text.dim,
    fontSize: 12,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 4,
  },
  lostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 9,
    backgroundColor: `${LOST_XP_COLOR}24`,
  },
  lostLabel: {
    color: LOST_XP_COLOR,
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 0,
  },
  cardStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 8,
    rowGap: 6,
    marginTop: 4,
  },
});
