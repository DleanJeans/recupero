import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { ExpandableMap } from '../../components/expandable-map';
import { SunlightActions } from '../../components/needs/sunlight-actions';
import { SUNLIGHT_COLOR } from '../../components/needs/sunlight-bar-row';
import { SunlightLuxChart } from '../../components/needs/sunlight-lux-chart';
import { SunlightNowCard } from '../../components/needs/sunlight-now-card';
import { SunlightPlacesMapView } from '../../components/needs/sunlight-places-map-view';
import { SunlightSessionEditor } from '../../components/needs/sunlight-session-editor';
import { SunlightSettings } from '../../components/needs/sunlight-settings';
import { SunlightTimeline } from '../../components/needs/sunlight-timeline';
import { SunlightWeekChart } from '../../components/needs/sunlight-week-chart';
import { ScreenFrame } from '../../components/screen-frame';
import { ScreenTitleIcon } from '../../components/sidebar/screen-title-icon';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { resyncReminders } from '../../hooks/use-reminder-engine';
import { useSunlight } from '../../hooks/use-sunlight';
import { useSunlightTimeline } from '../../hooks/use-sunlight-timeline';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useSunlightStore } from '../../store/sunlight-store';
import type { RootStackParamList } from '../../types/navigation';
import type { SunlightRange, SunlightStretch } from '../../types/sunlight';
import { Colors } from '../../utils/colors';
import { LOCATION_ALWAYS_LABEL } from '../../utils/location-permission-text';
import { requestBackgroundLocationPermission } from '../../utils/reminder-geofencing';
import { syncSunlight } from '../../utils/sunlight-sync';
import { formatLux, formatSunlightMinutes } from '../../utils/sunlight-utils';
import { formatTime } from '../../utils/time-utils';

/** Sunlight in four sections: Now (status, minutes, light dose, actions), Today (route + timeline), week, Settings. */
export function SunlightScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const sunlight = useSunlight();
  const [pickedDay, setPickedDay] = useState<number | undefined>(undefined);
  const scrollRef = useRef<ScrollView>(null);
  const todaySectionY = useRef(0);
  const shownDay = sunlight.days.find(day => day.dayStart === pickedDay) ?? sunlight.today;
  const isToday = shownDay.dayStart === sunlight.today.dayStart;
  const timeline = useSunlightTimeline(sunlight, shownDay.dayStart);
  const insets = useSafeAreaInsets();
  const deleteRange = useSunlightStore(state => state.deleteRange);
  const deleteManualSession = useSunlightStore(state => state.deleteManualSession);
  const [justAllowed, setJustAllowed] = useState(false);
  const [editing, setEditing] = useState<SunlightStretch | null>(null);
  const [adding, setAdding] = useState<SunlightRange | null>(null);
  const locationAllowed = sunlight.locationAllowed || justAllowed;
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [width, onLayout] = useMeasuredWidth();
  // Wide windows: Now, Past week and Settings on the left; the picked day (chart, map, timeline) on the right.
  const twoPane = landscape;

  useEffect(() => {
    // Only the phone checks where you are and fetches the forecast; the web shows what it synced.
    if (sunlight.tracksHere) void syncSunlight(true);
  }, [sunlight.tracksHere]);

  const pickDay = (dayStart: number) => {
    setPickedDay(dayStart === sunlight.today.dayStart ? undefined : dayStart);
    // In two panes the day sits at the top of the right column.
    scrollRef.current?.scrollTo({ y: twoPane ? 0 : Math.max(0, todaySectionY.current - 8), animated: true });
  };

  const { today, goalMinutes, days } = sunlight;
  // A stretch out that's too short to count yet still shows, so it never looks like nothing is running.
  const pendingSince =
    isToday &&
    sunlight.status.kind === 'counting' &&
    !sunlight.manualSession &&
    sunlight.outSince != null &&
    !today.stretches.some(stretch => stretch.ongoing)
      ? sunlight.outSince
      : undefined;
  const done = today.minutes >= goalMinutes;
  const sunWindow =
    today.sunrise != null && today.sunset != null
      ? `Sun up ${formatTime(today.sunrise)} – ${formatTime(today.sunset)}`
      : 'Sunrise and sunset need a saved place or a location check';

  const allowLocation = async () => {
    const granted = await requestBackgroundLocationPermission();
    setJustAllowed(granted);
    if (granted) await resyncReminders();
    else await Linking.openSettings();
  };

  const confirmDelete = (stretch: SunlightStretch) => {
    const minutes = formatSunlightMinutes(Math.floor((stretch.end - stretch.start) / 60_000));
    Alert.alert(
      'Delete session',
      `Remove ${formatTime(stretch.start)} – ${formatTime(stretch.end)} (${minutes}) from your sunlight time?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            stretch.manual || stretch.edited
              ? deleteManualSession(stretch.start)
              : deleteRange({ start: stretch.start, end: stretch.end }),
        },
      ],
    );
  };

  const nowBlock = (
    <>
      <CueSectionLabel>Now</CueSectionLabel>
      <SunlightNowCard sunlight={sunlight} />
      {!locationAllowed && (
        <View style={styles.warning}>
          <Text style={styles.warningText}>
            Location isn't set to "{LOCATION_ALWAYS_LABEL}", so leaving and arriving at places isn't tracked.
          </Text>
          <Pressable
            onPress={allowLocation}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={styles.warningAction}>Allow</Text>
          </Pressable>
        </View>
      )}
      {sunlight.tracksHere && !sunlight.hasPlaces && (
        <Pressable
          onPress={() => navigation.navigate('LocationEdit')}
          accessibilityRole="button"
        >
          <Text style={styles.hint}>
            Save the places where you spend time indoors (Home, work), so time away from them counts.{' '}
            <Text style={styles.hintLink}>Add place</Text>
          </Text>
        </Pressable>
      )}
      {sunlight.tracksHere && <SunlightActions sunlight={sunlight} />}
    </>
  );
  const dayBlock = (
    <>
      <View
        style={styles.dayHeader}
        onLayout={event => {
          todaySectionY.current = event.nativeEvent.layout.y;
        }}
      >
        <CueSectionLabel>
          {isToday
            ? 'Today'
            : `${new Date(shownDay.dayStart).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} · ${formatSunlightMinutes(shownDay.minutes)}`}
        </CueSectionLabel>
        {!isToday && (
          <Pressable
            onPress={() => setPickedDay(undefined)}
            hitSlop={8}
            accessibilityRole="button"
          >
            <Text style={styles.backToToday}>Back to today</Text>
          </Pressable>
        )}
      </View>
      <SunlightLuxChart
        day={shownDay}
        weather={sunlight.weather}
        now={sunlight.now}
        isToday={isToday}
      />
      <ExpandableMap>
        {map => (
          <SunlightPlacesMapView
            path={timeline.path}
            dayStart={shownDay.dayStart}
            isToday={isToday}
            {...map}
          />
        )}
      </ExpandableMap>
      <SunlightTimeline
        items={timeline.items}
        dwells={timeline.dwells}
        pendingSince={pendingSince}
        onEdit={setEditing}
        onAddGap={setAdding}
        daylight={
          shownDay.polar === 'night'
            ? 'none'
            : shownDay.sunrise != null && shownDay.sunset != null
              ? { start: shownDay.sunrise, end: shownDay.sunset }
              : undefined
        }
      />
    </>
  );
  const weekBlock = (
    <>
      <CueSectionLabel>Past week</CueSectionLabel>
      <SunlightWeekChart
        days={days}
        goalMinutes={goalMinutes}
        selectedDayStart={shownDay.dayStart}
        onSelect={pickDay}
      />

      <CueSectionLabel>Settings</CueSectionLabel>
      <SunlightSettings sunlight={sunlight} />
    </>
  );

  return (
    <ScreenFrame
      onClose={() => navigation.goBack()}
      headerContent={
        <>
          <ScreenTitleIcon id="sunlight" />
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            Sunlight
            <Text style={{ color: done ? Colors.type.desirable : SUNLIGHT_COLOR }}>
              {` · ${formatSunlightMinutes(today.minutes)} / ${formatSunlightMinutes(goalMinutes)}`}
            </Text>
          </Text>
        </>
      }
    >
      <View style={styles.sheet}>
        <ScrollView
          ref={scrollRef}
          onLayout={onLayout}
          contentContainerStyle={[
            styles.content,
            wideContentStyle(wide, undefined, landscape),
            { paddingBottom: 32 + insets.bottom },
          ]}
        >
          <Text style={styles.subtitle}>
            {sunWindow}
            {sunlight.luxNow != null ? ` · ${formatLux(sunlight.luxNow)} now` : ''}
            {today.lux != null ? ` · ${formatLux(today.lux)} avg while out` : ''}
          </Text>

          {twoPane ? (
            <View style={styles.panes}>
              <View style={styles.pane}>
                {nowBlock}
                {weekBlock}
              </View>
              <View style={styles.pane}>{dayBlock}</View>
            </View>
          ) : (
            <>
              {nowBlock}
              {dayBlock}
              {weekBlock}
            </>
          )}
        </ScrollView>
      </View>
      {adding && (
        <SunlightSessionEditor
          isNew
          stretch={{ ...adding, ongoing: false }}
          onClose={() => setAdding(null)}
          onDelete={() => setAdding(null)}
        />
      )}
      {editing && (
        <SunlightSessionEditor
          stretch={editing}
          onClose={() => setEditing(null)}
          onDelete={() => {
            const stretch = editing;
            setEditing(null);
            confirmDelete(stretch);
          }}
        />
      )}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
  },
  content: {
    gap: 8,
    paddingHorizontal: 16,
  },
  title: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    color: Colors.text.muted,
    fontSize: 12,
    lineHeight: 16,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.status.error,
    borderRadius: 10,
    padding: 10,
  },
  warningText: {
    flex: 1,
    color: Colors.text.secondary,
    fontSize: 12,
    lineHeight: 17,
  },
  warningAction: {
    color: Colors.status.dangerLight,
    fontSize: 13,
    fontWeight: '700',
  },
  panes: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
  },
  pane: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    gap: 8,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  backToToday: {
    color: SUNLIGHT_COLOR,
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  hintLink: {
    color: SUNLIGHT_COLOR,
    fontWeight: '700',
  },
  hint: {
    color: Colors.text.faint,
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 4,
  },
});
