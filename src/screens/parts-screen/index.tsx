import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { PartAskSheet } from '../../components/parts/part-ask-sheet';
import { PartDetail } from '../../components/parts/part-detail';
import { PartKinds } from '../../components/parts/part-kinds';
import { PartsActions } from '../../components/parts/parts-actions';
import { PartsBody } from '../../components/parts/parts-body';
import { PartsHidden } from '../../components/parts/parts-hidden';
import { PartsInfoSheet } from '../../components/parts/parts-info-sheet';
import { PartsMap } from '../../components/parts/parts-map';
import { SafeAreaView } from '../../components/safe-area-view';
import { SegmentedControl } from '../../components/segmented-control';
import { Text } from '../../components/text';
import { PARTS_INTRO } from '../../data/parts-guide';
import { useMeasuredSize } from '../../hooks/use-measured-size';
import { usePartMeeting } from '../../hooks/use-part-meeting';
import { usePartsStore } from '../../store/parts-store';
import { useScreenUiStore } from '../../store/screen-ui-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import type { PartQuestion } from '../../types/part';
import { Colors } from '../../utils/colors';
import { PART_TEXT } from '../../utils/part-styles';

const VIEWS = [
  { id: 'map', label: 'Map', icon: 'graph-outline' },
  { id: 'body', label: 'Body', icon: 'human-handsdown' },
] as const;

/** Room for a part's page beside the map. */
const PANEL_MIN_WIDTH = 840;
const PANEL_MIN_HEIGHT = 480;
/** How long a new part takes to grow in on the map. */
const POP_MS = 1500;

/** The map of the person's parts (Internal Family Systems), with one small next step under it. */
export function PartsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Parts'>>();
  const hidden = useSettingsStore(state => state.hidePrivate);
  const count = usePartsStore(state => state.parts.length);
  const selected = usePartsStore(state => state.parts.find(part => part.id === params?.partId));
  const view = useScreenUiStore(state => state.partsView);
  const setView = useScreenUiStore(state => state.setPartsView);
  const { meet } = usePartMeeting();
  const [{ width, height }, onLayout] = useMeasuredSize();
  const [info, setInfo] = useState<'how' | 'you'>();
  const [asking, setAsking] = useState<{ partId: string; question: PartQuestion }>();

  // Growing in is for the first look only, not for each time the map is shown again
  const { isNew } = params ?? {};
  useEffect(() => {
    if (!isNew) return;
    const timer = setTimeout(() => navigation.setParams({ isNew: undefined }), POP_MS);
    return () => clearTimeout(timer);
  }, [isNew, navigation]);

  const landscape = width > height;
  const panel = landscape && width >= PANEL_MIN_WIDTH && height >= PANEL_MIN_HEIGHT;
  const openPart = (partId: string) => {
    if (panel) navigation.setParams({ partId, isNew: undefined });
    else navigation.navigate('Part', { partId });
  };
  const ask = (partId: string) => setAsking({ partId, question: 'fear' });

  if (hidden) return <PartsHidden />;

  const intro = <Text style={styles.intro}>{PARTS_INTRO}</Text>;
  const actions = <PartsActions onAsk={ask} />;
  const bottom = { paddingBottom: 12 + insets.bottom };

  const getPanel = () => {
    if (!panel) {
      return (
        <View style={[styles.side, bottom]}>
          {count === 0 ? (
            <ScrollView
              style={styles.fill}
              showsVerticalScrollIndicator={false}
            >
              {intro}
            </ScrollView>
          ) : (
            <View style={styles.fill} />
          )}
          {actions}
        </View>
      );
    }
    return (
      <View style={styles.panel}>
        <ScrollView
          key={selected?.id}
          style={styles.fill}
          contentContainerStyle={styles.panelContent}
        >
          {selected ? (
            <>
              <View style={styles.panelButtons}>
                {selected.role === 'exile' ? null : (
                  <Button
                    style={styles.sit}
                    onPress={() => meet(selected.id)}
                  >
                    Sit with it again
                  </Button>
                )}
                <Button
                  style={styles.edit}
                  onPress={() => navigation.navigate('PartForm', { partId: selected.id })}
                >
                  Edit
                </Button>
              </View>
              <PartDetail
                part={selected}
                narrow
                onOpenPart={openPart}
                onAsk={question => setAsking({ partId: selected.id, question })}
              />
            </>
          ) : (
            <>
              <Text style={styles.panelTitle}>You have parts. Everyone does.</Text>
              {intro}
              <PartKinds />
            </>
          )}
        </ScrollView>
        <View style={[styles.panelActions, bottom]}>{actions}</View>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title="Parts"
        right={
          <Button
            variant="icon"
            onPress={() => setInfo('how')}
            accessibilityLabel="How it works"
          >
            <Ionicons
              name="help-circle-outline"
              size={24}
              color={Colors.text.secondary}
            />
          </Button>
        }
      />
      <View
        style={[styles.fill, landscape && styles.sideBySide]}
        onLayout={onLayout}
      >
        {width > 0 && (
          <>
            {count === 0 && !landscape ? <View style={styles.introRow}>{intro}</View> : null}
            <View style={[styles.mapColumn, landscape && { paddingBottom: 12 + insets.bottom }]}>
              <View style={styles.viewRow}>
                <View style={styles.views}>
                  <SegmentedControl
                    options={VIEWS}
                    value={view}
                    onChange={setView}
                    small
                  />
                </View>
                <Text
                  style={styles.count}
                  numberOfLines={1}
                >
                  {count === 0 ? 'No parts yet' : `${count} ${count === 1 ? 'part' : 'parts'}`}
                </Text>
              </View>
              {view === 'map' ? (
                <PartsMap
                  selectedId={panel ? selected?.id : undefined}
                  newId={params?.isNew ? params.partId : undefined}
                  onPressPart={openPart}
                  onPressYou={() => setInfo('you')}
                />
              ) : (
                <PartsBody onPressPart={openPart} />
              )}
            </View>
            {landscape ? getPanel() : <View style={[styles.foot, bottom]}>{actions}</View>}
          </>
        )}
      </View>
      {info ? (
        <PartsInfoSheet
          topic={info}
          onClose={() => setInfo(undefined)}
        />
      ) : null}
      {asking ? (
        <PartAskSheet
          {...asking}
          onClose={() => setAsking(undefined)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  fill: { flex: 1, minHeight: 0 },
  sideBySide: { flexDirection: 'row' },
  introRow: { paddingHorizontal: 16, paddingBottom: 12 },
  intro: { color: PART_TEXT, fontSize: 15, lineHeight: 22 },
  mapColumn: { flex: 1, minWidth: 0, minHeight: 0, paddingHorizontal: 12 },
  viewRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 8 },
  views: { width: 200 },
  count: { color: Colors.text.light, fontSize: 14, flexShrink: 0 },
  foot: { paddingTop: 12, paddingHorizontal: 16 },
  side: { width: 300, paddingRight: 16, gap: 10 },
  panel: { width: 400, borderLeftWidth: 1, borderLeftColor: Colors.border.default },
  panelContent: { padding: 20, paddingTop: 4, gap: 14 },
  panelTitle: { color: Colors.text.primary, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  panelButtons: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  sit: { flex: 1 },
  edit: { minWidth: 84 },
  panelActions: { paddingHorizontal: 20, paddingTop: 12 },
});
