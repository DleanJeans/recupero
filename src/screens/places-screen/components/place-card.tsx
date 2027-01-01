import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BehaviorIcon } from '../../../components/behavior-icon';
import { Button } from '../../../components/button';
import { IconTile } from '../../../components/icon-tile';
import { Text } from '../../../components/text';
import type { SavedPlace } from '../../../types/cue';
import { Colors } from '../../../utils/colors';
import { getPlaceEmoji } from '../../../utils/cue-utils';
import { formatPlaceDuration, type PlaceUses, type PlaceWeek } from '../../../utils/places-screen-utils';
import { PlaceWeekBars } from './place-week-bars';

interface PlaceCardProps {
  place: SavedPlace;
  /** Undefined for places that count as outside: their time isn't kept. */
  week?: PlaceWeek;
  uses: PlaceUses;
  sunlightOn: boolean;
  /** "Today, 2:30 PM", when you're not there now. */
  lastHere?: string;
  /** "2:55 PM" or "yesterday, 11:36 PM", when you're there now. */
  hereSince?: string;
  /** "Ana and Ben live here", and whether being here fills Social. */
  home: { text?: string; fillsSocial: boolean };
  /** Picks who lives here. */
  onHousehold?: () => void;
  bottomInset: number;
  onClose: () => void;
  onLogs: () => void;
  onEdit: () => void;
  onDirections: () => void;
  /** Set while a place is being chosen for someone, e.g. "Sam lives here". */
  useLabel?: string;
  onUse?: () => void;
}

/** Everything about one place, shown over the map after tapping its pin or row. */
export function PlaceCard({
  place,
  week,
  uses,
  sunlightOn,
  lastHere,
  hereSince,
  home,
  onHousehold,
  bottomInset,
  onClose,
  onLogs,
  onEdit,
  onDirections,
  useLabel,
  onUse,
}: PlaceCardProps) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: 14 + bottomInset }]}
    >
      <View style={styles.head}>
        <IconTile
          value={getPlaceEmoji(place)}
          size={48}
          radius={12}
          emojiSize={25}
        />
        <View style={styles.copy}>
          <View style={styles.nameRow}>
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {place.name}
            </Text>
            {place.isHome && <Text style={styles.homeTag}>HOME</Text>}
          </View>
          <Text
            style={styles.detail}
            numberOfLines={1}
          >
            {place.address ? `${place.address} · ` : ''}
            {place.radiusM} m
          </Text>
        </View>
        <Button
          variant="icon"
          onPress={onClose}
          accessibilityLabel="Close"
          style={styles.close}
        >
          <Ionicons
            name="close"
            size={22}
            color={Colors.text.secondary}
          />
        </Button>
      </View>

      {hereSince && (
        <View style={styles.now}>
          <View style={styles.nowDot} />
          <Text style={styles.nowText}>Here since {hereSince}</Text>
          {week && <Text style={styles.nowTime}>{formatPlaceDuration(week.days[week.days.length - 1])}</Text>}
        </View>
      )}

      {home.text || onHousehold ? (
        <Pressable
          onPress={onHousehold}
          disabled={!onHousehold}
          style={({ pressed }) => [styles.household, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={home.text ? `${home.text}, change` : 'Add who lives here'}
        >
          <Ionicons
            name="people-outline"
            size={20}
            color={Colors.cue.location}
          />
          <View style={styles.copy}>
            <Text
              style={styles.householdText}
              numberOfLines={2}
            >
              {home.text ?? 'Add who lives here'}
            </Text>
            {home.fillsSocial && week && sunlightOn ? (
              <Text style={styles.small}>Social fills while you're here</Text>
            ) : null}
          </View>
          {onHousehold ? (
            <Ionicons
              name={home.text ? 'create-outline' : 'add'}
              size={18}
              color={Colors.text.light}
            />
          ) : null}
        </Pressable>
      ) : null}

      {!week ? (
        <View style={styles.note}>
          <Ionicons
            name="sunny"
            size={20}
            color={Colors.energy}
          />
          <Text style={styles.noteText}>Counts as outside in Sunlight, so time here isn't kept.</Text>
        </View>
      ) : (
        <View style={styles.week}>
          <View style={styles.total}>
            <Text
              style={styles.totalValue}
              numberOfLines={1}
            >
              {week.totalMin > 0 || sunlightOn ? formatPlaceDuration(week.totalMin) : '–'}
            </Text>
            <Text style={styles.small}>
              last 7 days, {week.visits} {week.visits === 1 ? 'visit' : 'visits'}
            </Text>
            {lastHere && <Text style={styles.small}>Last here: {lastHere}</Text>}
            {!sunlightOn && <Text style={styles.small}>Turn on Sunlight to keep time.</Text>}
          </View>
          <PlaceWeekBars
            days={week.days}
            dates={week.dates}
          />
        </View>
      )}

      {uses.logged.length > 0 && (
        <View style={styles.logged}>
          <Text style={styles.small}>Logged here, 90 days</Text>
          <View style={styles.chips}>
            {uses.logged.map(({ behavior, count }) => (
              <View
                key={behavior.id}
                style={styles.chip}
              >
                <BehaviorIcon
                  behavior={behavior}
                  size={14}
                />
                <Text
                  style={styles.chipName}
                  numberOfLines={1}
                >
                  {behavior.name}
                </Text>
                <Text style={styles.chipCount}>{count}×</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {(uses.autoLogs.length > 0 || uses.reminders > 0) && (
        <View style={styles.uses}>
          {uses.autoLogs.length > 0 && (
            <View style={styles.use}>
              <Ionicons
                name="timer"
                size={16}
                color={Colors.cue.location}
              />
              <Text style={styles.useText}>Auto-logs {uses.autoLogs.join(', ')}</Text>
            </View>
          )}
          {uses.reminders > 0 && (
            <View style={styles.use}>
              <Ionicons
                name="notifications-outline"
                size={16}
                color={Colors.cue.location}
              />
              <Text style={styles.useText}>
                {uses.reminders} {uses.reminders === 1 ? 'reminder' : 'reminders'}
              </Text>
            </View>
          )}
        </View>
      )}

      {onUse && (
        <Button
          variant="primary"
          onPress={onUse}
        >
          {useLabel}
        </Button>
      )}

      <View style={styles.actions}>
        {[
          { label: 'Logs', icon: 'list' as const, onPress: onLogs },
          { label: 'Edit', icon: 'create-outline' as const, onPress: onEdit },
          { label: 'Directions', icon: 'navigate' as const, onPress: onDirections },
        ].map(action => (
          <Button
            key={action.label}
            onPress={action.onPress}
            style={styles.action}
          >
            <View style={styles.actionContent}>
              <Ionicons
                name={action.icon}
                size={17}
                color={Colors.text.primary}
              />
              <Text
                style={styles.actionText}
                numberOfLines={1}
              >
                {action.label}
              </Text>
            </View>
          </Button>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: 14, paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: { flexShrink: 1, color: Colors.text.primary, fontSize: 19, fontWeight: '700' },
  homeTag: {
    color: Colors.cue.location,
    backgroundColor: `${Colors.cue.location}1f`,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 2,
    fontSize: 9,
    fontWeight: '800',
  },
  detail: { color: Colors.text.muted, fontSize: 13 },
  close: { justifyContent: 'center', borderRadius: 22, backgroundColor: Colors.bg.input },
  now: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nowDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#2f8df5' },
  nowText: { flex: 1, color: '#8fc6f7', fontSize: 14, fontWeight: '600' },
  nowTime: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  household: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  householdText: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.6 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  noteText: { flex: 1, color: Colors.text.secondary, fontSize: 14 },
  week: { flexDirection: 'row', alignItems: 'flex-end', gap: 18 },
  total: { flex: 1, minWidth: 0, gap: 3 },
  totalValue: { color: Colors.text.primary, fontSize: 30, fontWeight: '700' },
  small: { color: Colors.text.muted, fontSize: 13 },
  logged: { gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    backgroundColor: Colors.bg.input,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipName: { flexShrink: 1, color: Colors.text.primary, fontSize: 13 },
  chipCount: { color: '#9fd0fb', fontSize: 13, fontWeight: '700' },
  uses: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  use: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  useText: { flexShrink: 1, color: Colors.text.secondary, fontSize: 13 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, justifyContent: 'center', minHeight: 46, borderRadius: 12, paddingHorizontal: 4 },
  actionContent: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  actionText: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
});
