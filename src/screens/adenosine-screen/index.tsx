import { useNavigation } from '@react-navigation/native';
import React, { useRef } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CueSectionLabel } from '../../components/cues/cue-section-label';
import { type IconTab, IconTabs } from '../../components/icon-tabs';
import { FitbitConnectRow } from '../../components/needs/fitbit-connect-row';
import { ScreenFrame } from '../../components/screen-frame';
import { ScreenTitleIcon } from '../../components/sidebar/screen-title-icon';
import { Text } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useAdenosine } from '../../hooks/use-adenosine';
import { useAdenosineChart } from '../../hooks/use-adenosine-chart';
import { useAdenosineGraphPlay } from '../../hooks/use-adenosine-graph-play';
import { useAdenosineTonight } from '../../hooks/use-adenosine-tonight';
import { useIsLandscape, useIsWide, useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useHealthStore } from '../../store/health-store';
import { type AdenosineTab, useScreenUiStore } from '../../store/screen-ui-store';
import { describeAdenosineData, formatShortDate } from '../../utils/adenosine-utils';
import { Colors } from '../../utils/colors';
import { isSleepUnset } from '../../utils/google-health-utils';
import { PANEL_EXTRA_ROWS } from '../../utils/need-utils';
import { AdenosineDetails } from './components/adenosine-details';
import { AdenosineGraph } from './components/adenosine-graph';
import { AdenosineHowItWorks } from './components/adenosine-how-it-works';
import { AdenosineNeedsToggle } from './components/adenosine-needs-toggle';
import { AdenosineNowCard } from './components/adenosine-now-card';
import { AdenosineSettingsCard } from './components/adenosine-settings-card';
import { AdenosineSleepsCard } from './components/adenosine-sleeps-card';
import { AdenosineSyncButton } from './components/adenosine-sync-button';

const GRAPH_TAB: IconTab<AdenosineTab> = { id: 'graph', label: 'Graph', icon: 'analytics-outline' };
const HOW_TAB: IconTab<AdenosineTab> = { id: 'how', label: 'How it works', icon: 'help-circle-outline' };
const TABS = [GRAPH_TAB, { id: 'sleeps', label: 'Sleeps', icon: 'bed-outline' }, HOW_TAB] as const;
/** Wide windows always show the sleeps, on the left. */
const WIDE_TABS = [GRAPH_TAB, HOW_TAB];

const GRAPH_HEIGHT = 140;
const WIDE_GRAPH_HEIGHT = 250;
/** In a window lower than this the graph scrolls with its settings, or they'd have no room left. */
const PIN_GRAPH_MIN_HEIGHT = 700;
/** Width of the right pane from which the settings take two columns. */
const TWO_COLUMN_SETTINGS_MIN = 600;

/** Adenosine (sleep pressure): buildup now, with tabs under it for the graph and its settings, recent sleeps, and how it's counted. */
export function AdenosineScreen() {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const adenosine = useAdenosine();
  const { tonight, missedBedtime } = useAdenosineTonight(adenosine);
  const chart = useAdenosineChart({ ...adenosine, tonightAt: tonight?.at });
  const savedTab = useScreenUiStore(state => state.adenosineTab);
  const setTab = useScreenUiStore(state => state.setAdenosineTab);
  const syncError = useHealthStore(state => state.lastError != null);
  const connected = useHealthStore(state => state.tokens != null);
  const sleepUnset = useHealthStore(isSleepUnset);
  const graphScroll = useRef<ScrollView>(null);
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const [paneWidth, onPaneLayout] = useMeasuredWidth();
  const { label } = PANEL_EXTRA_ROWS.adenosine;
  const { sleeps } = adenosine;
  const tab = landscape && savedTab === 'sleeps' ? 'graph' : savedTab;
  const pinGraph = !landscape && windowHeight >= PIN_GRAPH_MIN_HEIGHT;

  const { reveal, replayLastNight, playFromLeft, onSyncPress, onTouch } = useAdenosineGraphPlay({
    sleeps,
    start: chart.start,
    end: chart.end,
    // The graph is at the top of its tab
    scrollToGraph: () => {
      setTab('graph');
      graphScroll.current?.scrollTo({ y: 0, animated: true });
    },
  });

  const scrollProps = {
    // A wheel or the keyboard scrolls without a touch.
    onScroll: onTouch,
    scrollEventThrottle: 100,
    contentContainerStyle: [styles.content, { paddingBottom: 32 + insets.bottom }],
  };
  const graph = (
    <AdenosineGraph
      chart={chart}
      height={landscape ? WIDE_GRAPH_HEIGHT : GRAPH_HEIGHT}
      reveal={reveal}
      onReplay={replayLastNight}
    />
  );
  const sleepsContent = (
    <>
      <AdenosineDetails adenosine={adenosine} />
      {sleeps.length > 0 && <CueSectionLabel>Sleeps</CueSectionLabel>}
      <AdenosineSleepsCard sleeps={sleeps} />
      {/* Connected and working, its Sync now is in the top bar. */}
      {(!connected || syncError || sleepUnset) && <FitbitConnectRow onSyncPress={onSyncPress} />}
    </>
  );

  const tabContent = (
    <>
      {tab === 'graph' && (
        <>
          {pinGraph && <View style={styles.pinned}>{graph}</View>}
          <ScrollView
            key="graph"
            ref={graphScroll}
            {...scrollProps}
          >
            {!pinGraph && graph}
            <AdenosineSettingsCard
              dataNote={describeAdenosineData(adenosine, formatShortDate)}
              onPlayGraph={playFromLeft}
              twoColumns={landscape && paneWidth >= TWO_COLUMN_SETTINGS_MIN}
            />
            {!landscape && <AdenosineNeedsToggle />}
          </ScrollView>
        </>
      )}
      {tab === 'sleeps' && (
        <ScrollView
          key="sleeps"
          {...scrollProps}
        >
          {sleepsContent}
        </ScrollView>
      )}
      {tab === 'how' && (
        <ScrollView
          key="how"
          {...scrollProps}
        >
          <AdenosineHowItWorks />
        </ScrollView>
      )}
    </>
  );

  return (
    <ScreenFrame
      onClose={() => navigation.goBack()}
      headerContent={
        <>
          <ScreenTitleIcon id="adenosine" />
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {label}
          </Text>
        </>
      }
      rightContent={<AdenosineSyncButton onSyncPress={onSyncPress} />}
    >
      <View
        style={[styles.body, wideContentStyle(wide, undefined, landscape)]}
        // Sees every touch and takes none.
        onStartShouldSetResponderCapture={() => {
          onTouch();
          return false;
        }}
      >
        {landscape ? (
          <View style={styles.panes}>
            <View style={styles.sidePane}>
              <ScrollView {...scrollProps}>
                <AdenosineNowCard
                  adenosine={adenosine}
                  tonight={tonight}
                  missedBedtime={missedBedtime}
                />
                {sleepsContent}
                <AdenosineNeedsToggle />
              </ScrollView>
            </View>
            <View
              style={styles.mainPane}
              onLayout={onPaneLayout}
            >
              <IconTabs
                tabs={WIDE_TABS}
                active={tab}
                onChange={setTab}
                lineColor={Colors.bg.input}
              />
              {tabContent}
            </View>
          </View>
        ) : (
          <>
            <View style={styles.now}>
              <AdenosineNowCard
                adenosine={adenosine}
                tonight={tonight}
                missedBedtime={missedBedtime}
              />
            </View>
            <IconTabs
              tabs={TABS}
              active={tab}
              onChange={setTab}
              lineColor={Colors.bg.input}
            />
            {tabContent}
          </>
        )}
      </View>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  title: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
  },
  now: { paddingHorizontal: 16, paddingTop: 4 },
  pinned: { paddingHorizontal: 16 },
  content: { gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  panes: { flex: 1, flexDirection: 'row' },
  sidePane: { flex: 2, flexBasis: 0, minWidth: 0 },
  mainPane: { flex: 3, flexBasis: 0, minWidth: 0 },
});
