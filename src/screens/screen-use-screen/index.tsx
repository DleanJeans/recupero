import { StackActions, useIsFocused, useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ColumnFlow } from '../../components/column-flow';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { PillTabs } from '../../components/pill-tabs';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { getSidebarScreen, SIDEBAR_SCREENS, type SidebarRoute } from '../../data/sidebar-screens';
import { useScreenPreviewStore } from '../../store/screen-preview-store';
import { useScreenUseStore } from '../../store/screen-use-store';
import { useSettingsStore } from '../../store/settings-store';
import { Colors } from '../../utils/colors';
import { addDaysToDateString, toDateString } from '../../utils/date-utils';
import { type ScreenUseSort, sortScreenUse, summarizeScreenUse } from '../../utils/screen-use-utils';
import { ScreenUseRowItem } from './components/screen-use-row';
import { ScreenUseSortChips } from './components/screen-use-sort-chips';

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: 'all', label: 'All time' },
];

/** Every screen but this one; While away is a popup, not a screen. */
const SCREEN_IDS = SIDEBAR_SCREENS.flatMap(screen => (screen.route && screen.route !== 'ScreenUse' ? [screen.id] : []));

/** Which screens are neglected: how often each was opened from the sidebar, when last, and for how long. */
export function ScreenUseScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  // Redraws on coming back, so the "ago" times are current
  useIsFocused();
  const days = useScreenUseStore(s => s.days);
  const dayCutoffHour = useSettingsStore(s => s.dayCutoffHour);
  const [range, setRange] = useState('30');
  const [order, setOrder] = useState<{ sort: ScreenUseSort; flipped: boolean }>({ sort: 'last', flipped: false });

  const now = Date.now();
  const fromDay =
    range === 'all' ? null : addDaysToDateString(toDateString(new Date(now), dayCutoffHour), 1 - Number(range));
  const rows = sortScreenUse(summarizeScreenUse(days, SCREEN_IDS, fromDay), order.sort, order.flipped);

  const preview = (route: SidebarRoute) => {
    useScreenPreviewStore.getState().start(route);
    navigation.dispatch(StackActions.push(route));
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Screen use"
        showBalance={false}
      />
      <PillTabs
        options={RANGES}
        value={range}
        onChange={setRange}
      />
      <ScreenUseSortChips
        sort={order.sort}
        flipped={order.flipped}
        onPress={sort => setOrder(current => ({ sort, flipped: current.sort === sort && !current.flipped }))}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}>
        <ColumnFlow
          gap={6}
          maxCols={3}
        >
          {rows.map(row => {
            const screen = getSidebarScreen(row.screenId);
            const route = screen?.route;
            return (
              screen &&
              route && (
                <ScreenUseRowItem
                  key={row.screenId}
                  screen={screen}
                  row={row}
                  now={now}
                  onPress={() => preview(route)}
                />
              )
            );
          })}
        </ColumnFlow>
        <Text style={styles.note}>Only openings from the sidebar count.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: { paddingHorizontal: 16 },
  note: { color: Colors.text.faint, fontSize: 12, textAlign: 'center', paddingTop: 14 },
});
