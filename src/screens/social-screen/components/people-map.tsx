import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { AddTiesScreen } from '../../../components/people/add-ties-screen';
import { PeopleMapCanvas } from '../../../components/people/people-map-canvas';
import { TieEditorSheet } from '../../../components/people/tie-editor-sheet';
import { SegmentedControl } from '../../../components/segmented-control';
import { Text } from '../../../components/text';
import { useMapControlsBottom } from '../../../hooks/use-map-controls-bottom';
import { useMinuteTick } from '../../../hooks/use-minute-tick';
import { useSideBySide } from '../../../hooks/use-side-by-side';
import { useIsLandscape } from '../../../hooks/use-wide-layout';
import { useMapPanelStore } from '../../../store/map-panel-store';
import { usePeopleStore } from '../../../store/people-store';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import type { RootStackParamList } from '../../../types/navigation';
import type { Person } from '../../../types/person';
import { Colors } from '../../../utils/colors';
import {
  buildCircleLayout,
  buildTreeLayout,
  FEELING_COLORS,
  getDescendants,
  getMapGroups,
  getMapLines,
  getMyFamilyIds,
  getMyLink,
  getPointsOf,
  type LinesFilter,
  type MapLine,
  ME_ID,
  turnLayout,
} from '../../../utils/people-map-utils';
import { getSelfEmoji } from '../../../utils/self-utils';
import { PersonProfile } from '../../person-screen/components/person-profile';
import { type OpenTie, PersonMapPanel } from './person-map-panel';
import { PersonMapSheet } from './person-map-sheet';

type MapMode = 'tree' | 'circle';

const MODES = [
  { id: 'tree', label: 'Family tree', icon: 'family-tree' },
  { id: 'circle', label: 'Friend circle', icon: 'google-circles-communities' },
] as const;
const FILTERS = [
  { id: 'mine', label: 'Mine' },
  { id: 'group', label: 'Groups' },
  { id: 'all', label: 'All' },
] as const;

type Sheet =
  | { kind: 'person'; personId: string; tie?: OpenTie }
  // The profile beside the map, on a wide web window
  | { kind: 'profile'; personId: string }
  // The same for someone new, in the place of a dashed person
  | { kind: 'new'; missingId: string }
  | { kind: 'tie'; tieId?: string; aId: string; bId: string }
  | { kind: 'group' };

/**
 * Social's Map tab: your people as a family tree you are part of, or as a friend circle with you in the middle.
 * Lines show how people get along (red to green) and how strong the tie is (thin to thick).
 */
export function PeopleMap() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const people = usePeopleStore(state => state.people);
  const contacts = usePeopleStore(state => state.contacts);
  const ties = usePeopleStore(state => state.ties);
  const groups = usePeopleStore(state => state.groups);
  const myEmoji = usePeopleStore(state => getSelfEmoji(state.selfProfile[0]));
  const now = useMinuteTick();
  const sidePanel = useSideBySide(PANEL_MIN_WIDTH);
  const landscape = useIsLandscape();
  const mode = useScreenUiStore(state => state.socialMapMode);
  const setMode = useScreenUiStore(state => state.setSocialMapMode);
  const treeTurn = useScreenUiStore(state => state.familyTreeTurn);
  const turnTree = useScreenUiStore(state => state.turnFamilyTree);
  // Only for a tall window: a wide one already has the room
  const canTurn = mode === 'tree' && !landscape;
  const turn = canTurn ? treeTurn : 0;
  const sideways = turn !== 0;
  const controlsBottom = useMapControlsBottom();
  const [filter, setFilter] = useState<LinesFilter>('group');
  const [focusId, setFocusId] = useState<string>();
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [fit, setFit] = useState<{ key: string; ids?: string[] }>({ key: mode });

  const peopleById = useMemo(() => new Map<string, Person>(people.map(person => [person.id, person])), [people]);
  const personIds = useMemo(() => people.map(person => person.id), [people]);
  const mapGroups = useMemo(() => getMapGroups(groups, personIds), [groups, personIds]);
  const myLink = useCallback((personId: string) => getMyLink(personId, ties, contacts, now), [ties, contacts, now]);
  const myStrength = useCallback((personId: string) => myLink(personId).strength, [myLink]);
  // Apart from the circle, which is laid out again every minute as talks get older
  const uprightTree = useMemo(
    () => (mode === 'tree' ? buildTreeLayout(mapGroups, ties, folded, sideways) : undefined),
    [mode, mapGroups, ties, folded, sideways],
  );
  const tree = useMemo(() => uprightTree && turnLayout(uprightTree, turn), [uprightTree, turn]);
  const layout = useMemo(
    () => tree ?? buildCircleLayout(mapGroups, ties, myStrength, opened),
    [tree, mapGroups, ties, myStrength, opened],
  );
  const lines = useMemo(
    () => getMapLines({ mode, filter, focusId, positions: layout.positions, ties, mapGroups, myLink }),
    [mode, filter, focusId, layout, ties, mapGroups, myLink],
  );
  const nearIds = useMemo(() => {
    const near = new Set<string>(focusId ? [focusId] : []);
    for (const line of lines) {
      if (line.fromId === focusId) near.add(line.toId);
      if (line.toId === focusId) near.add(line.fromId);
    }
    return near;
  }, [lines, focusId]);
  const fitTo = useMemo(() => {
    const ids = fit.ids ?? (mode === 'tree' ? getMyFamilyIds(mapGroups, ties) : undefined);
    return ids ? getPointsOf(layout, ids) : [];
  }, [fit, mode, mapGroups, ties, layout]);

  const changeMode = (next: MapMode) => {
    setMode(next);
    setFocusId(undefined);
    setFit({ key: next });
  };

  // Everything that puts something else where an open profile is goes through here, so changes aren't lost unasked
  const leaveProfile = useMapPanelStore(state => state.leave);
  // Add ties sits over whatever is beside the map, so closing it goes back there
  const adding = useMapPanelStore(state => state.adding);
  const openAdd = useMapPanelStore(state => state.openAdd);
  const [mapPick, setMapPick] = useState<{ id: string }>();
  const inPanel = sidePanel || sheet?.kind === 'profile' || sheet?.kind === 'new';
  useEffect(() => () => useMapPanelStore.getState().closeAdd(), []);

  const openPerson = (personId: string) => {
    if (adding) {
      setFocusId(personId);
      setMapPick({ id: personId });
      return;
    }
    if (sheet?.kind === 'profile' && sheet.personId === personId) return setFocusId(personId);
    leaveProfile(() => {
      setFocusId(personId);
      setSheet({ kind: 'person', personId });
    });
  };

  const addMissing = (missingId: string) => {
    if (adding || (sheet?.kind === 'new' && sheet.missingId === missingId)) return;
    if (!sidePanel) {
      closeAll();
      navigation.navigate('Person', { missingId });
      return;
    }
    leaveProfile(() => {
      setFocusId(undefined);
      setSheet({ kind: 'new', missingId });
    });
  };

  const openLine = (line: MapLine) => {
    if (adding) return;
    if (!sidePanel) {
      setSheet({ kind: 'tie', tieId: line.tieId, aId: line.fromId, bId: line.toId });
      return;
    }
    // Your line that isn't set yet is listed under the other person
    const flip = !line.tieId && line.fromId === ME_ID;
    const personId = flip ? line.toId : line.fromId;
    leaveProfile(() => {
      setFocusId(personId);
      setSheet({ kind: 'person', personId, tie: { tieId: line.tieId, otherId: flip ? line.fromId : line.toId } });
    });
  };

  const openGroup = (groupId: string) => {
    setOpened(current => new Set([...current, groupId]));
    const group = mapGroups.find(item => item.id === groupId);
    setFit({ key: `group-${groupId}-${Date.now()}`, ids: [ME_ID, ...(group?.memberIds ?? [])] });
  };

  const toggleFold = (personId: string) => {
    setFolded(current => {
      const next = new Set(current);
      if (next.has(personId)) next.delete(personId);
      else next.add(personId);
      return next;
    });
  };

  const closeAll = () => {
    setSheet(null);
    setFocusId(undefined);
  };

  // Back to their ties, unless the profile was closed by deleting them
  const closeProfile = (personId: string) => {
    const kept = personId === ME_ID || usePeopleStore.getState().people.some(person => person.id === personId);
    if (kept) setSheet({ kind: 'person', personId });
    else closeAll();
  };

  const closeAdd = () => {
    useMapPanelStore.getState().closeAdd();
    setMapPick(undefined);
    setFocusId(sheet?.kind === 'person' || sheet?.kind === 'profile' ? sheet.personId : undefined);
  };

  const hasKids = (personId: string) => getDescendants([personId], ties).size > 0;
  const map = (
    <>
      <View style={[styles.controls, landscape && styles.oneRow]}>
        <SegmentedControl
          options={MODES}
          value={mode}
          onChange={changeMode}
          small={landscape}
          fit
        />
        {mode === 'circle' ? (
          <View style={styles.filterRow}>
            <Text style={styles.filterLabel}>Lines</Text>
            <View style={!landscape && styles.filter}>
              <SegmentedControl
                options={FILTERS}
                value={filter}
                onChange={setFilter}
                small
                fit
              />
            </View>
          </View>
        ) : null}
      </View>
      <View style={styles.map}>
        <PeopleMapCanvas
          mode={mode}
          layout={layout}
          lines={lines}
          people={peopleById}
          myEmoji={myEmoji}
          focusId={focusId}
          nearIds={nearIds}
          myStrength={myStrength}
          fitTo={fitTo}
          fitKey={fit.key}
          turn={turn}
          onTurn={canTurn ? turnTree : undefined}
          onPressPerson={openPerson}
          onPressMissing={addMissing}
          onPressLine={openLine}
          onPressBubble={openGroup}
          onPressFold={toggleFold}
          onPressBackground={() => setFocusId(undefined)}
        />
        <View
          pointerEvents="none"
          style={[styles.legend, { bottom: controlsBottom }]}
        >
          {mode === 'tree' ? (
            <>
              <Text style={styles.legendText}>Tap a person to see how they get along</Text>
              {layout.segments.some(segment => segment.broken) ? (
                <>
                  <View style={styles.broken}>
                    <View style={styles.brokenPart} />
                    <View style={styles.brokenPart} />
                  </View>
                  <Text style={styles.legendText}>Ex-partners</Text>
                </>
              ) : null}
              {layout.missing.length ? (
                <>
                  <View style={styles.missing} />
                  <Text style={styles.legendText}>Tap to add</Text>
                </>
              ) : null}
            </>
          ) : (
            <>
              <View style={[styles.swatch, { backgroundColor: FEELING_COLORS[2] }]} />
              <Text style={styles.legendText}>Good</Text>
              <View style={[styles.swatch, { backgroundColor: FEELING_COLORS[-2] }]} />
              <Text style={styles.legendText}>Bad</Text>
              <View style={[styles.swatch, styles.thin]} />
              <Text style={styles.legendText}>Weak</Text>
              <View style={[styles.swatch, styles.thick]} />
              <Text style={styles.legendText}>Strong</Text>
            </>
          )}
        </View>
      </View>
    </>
  );
  const personProps = (personId: string) => ({
    personId,
    folded: mode === 'tree' && hasKids(personId) ? folded.has(personId) : undefined,
    onClose: closeAll,
    onAddTie: () => openAdd(personId),
    onOpenProfile: () => {
      if (sidePanel) return setSheet({ kind: 'profile', personId });
      closeAll();
      navigation.navigate('Person', { personId });
    },
    onToggleFold: () => toggleFold(personId),
  });

  // The side column and the sheets stay outside the choice between map and hint, so the first person added doesn't
  // close them
  return (
    <View style={styles.container}>
      <View style={styles.body}>
        <View style={styles.main}>
          {people.length ? (
            map
          ) : (
            <View style={styles.empty}>
              <Text style={styles.hint}>Add people to see them as a family tree and a friend circle.</Text>
              <Button
                size="sm"
                onPress={() => openAdd()}
              >
                Add people
              </Button>
            </View>
          )}
        </View>
        {sidePanel && !adding && sheet?.kind === 'person' ? (
          <PersonMapPanel
            key={`${sheet.personId}-${sheet.tie?.tieId}-${sheet.tie?.otherId}`}
            initialTie={sheet.tie}
            {...personProps(sheet.personId)}
          />
        ) : null}
        {sheet?.kind === 'profile' ? (
          // Hidden rather than closed under Add ties, so what is typed there stays
          <View style={[styles.side, adding && styles.hidden]}>
            <PersonProfile
              key={sheet.personId}
              panel
              personId={sheet.personId}
              onClose={() => closeProfile(sheet.personId)}
            />
          </View>
        ) : null}
        {sheet?.kind === 'new' ? (
          <View style={[styles.side, adding && styles.hidden]}>
            <PersonProfile
              key={sheet.missingId}
              panel
              missingId={sheet.missingId}
              onClose={closeAll}
            />
          </View>
        ) : null}
        {adding ? (
          // The same element beside the map and as a modal, so a resized window keeps the picked names
          <View style={inPanel ? styles.side : undefined}>
            <AddTiesScreen
              anchorId={adding.anchorId}
              panel={inPanel}
              mapPick={mapPick}
              onSaved={inPanel ? ids => setFit({ key: `added-${Date.now()}`, ids: [ME_ID, ...ids] }) : undefined}
              onClose={closeAdd}
            />
          </View>
        ) : null}
      </View>
      {!sidePanel && !adding && sheet?.kind === 'person' ? (
        <PersonMapSheet
          {...personProps(sheet.personId)}
          onEditTie={(tieId, otherId) => setSheet({ kind: 'tie', tieId, aId: sheet.personId, bId: otherId })}
        />
      ) : null}
      {sheet?.kind === 'tie' ? (
        <TieEditorSheet
          tieId={sheet.tieId}
          aId={sheet.aId}
          bId={sheet.bId}
          onClose={() => setSheet(focusId ? { kind: 'person', personId: focusId } : null)}
        />
      ) : null}
    </View>
  );
}

/** The narrowest web window where a clicked person shows beside the map instead of over it. */
const PANEL_MIN_WIDTH = 900;

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1, flexDirection: 'row' },
  main: { flex: 1, minWidth: 0 },
  // As wide as the person panel, so the map doesn't move when it turns into the profile or Add ties
  side: { width: 380, maxWidth: '100%', borderLeftWidth: 1, borderLeftColor: Colors.border.default },
  hidden: { display: 'none' },
  controls: { gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  // Landscape: both choices share one row, and it wraps when the window is too narrow for them
  oneRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  filterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterLabel: { color: Colors.text.muted, fontSize: 12 },
  filter: { flex: 1 },
  map: { flex: 1, borderTopWidth: 1, borderTopColor: Colors.bg.card },
  legend: {
    position: 'absolute',
    left: 10,
    // Clear of the buttons on the other side
    maxWidth: '80%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(26,26,26,0.85)',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  legendText: { color: Colors.text.light, fontSize: 11, marginRight: 4 },
  swatch: { width: 16, height: 3, borderRadius: 2 },
  broken: { flexDirection: 'row', gap: 4 },
  brokenPart: { width: 7, height: 1.6, backgroundColor: Colors.text.muted },
  missing: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.text.light,
  },
  thin: { height: 1.5, backgroundColor: Colors.text.light },
  thick: { height: 6, backgroundColor: Colors.text.light },
  empty: { gap: 10, alignItems: 'flex-start', padding: 16 },
  hint: { color: Colors.text.muted, fontSize: 13, lineHeight: 19 },
});
