import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, type LayoutChangeEvent, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HouseholdSheet } from '../../components/people/household-sheet';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { useDiscardGuard } from '../../hooks/use-discard-guard';
import { useKeyboardVisible } from '../../hooks/use-keyboard-visible';
import { usePersonLabel } from '../../hooks/use-person-labels';
import { useBehaviorStore } from '../../store/behavior-store';
import { useCuesStore } from '../../store/cues-store';
import { usePeopleStore } from '../../store/people-store';
import { usePlacePickStore } from '../../store/place-pick-store';
import { useSettingsStore } from '../../store/settings-store';
import type { SavedPlace } from '../../types/cue';
import type { RootStackParamList } from '../../types/navigation';
import { Colors } from '../../utils/colors';
import { getPlaceEmoji, placeCueRef } from '../../utils/cue-utils';
import { confirmDiscard } from '../../utils/discard-guard-utils';
import { distanceMeters, findPlaceAtPoint, type GeoPoint } from '../../utils/geofence-utils';
import { describeResidents, getResidentIds } from '../../utils/household-utils';
import { getCurrentPoint } from '../../utils/location-utils';
import { resumeNeedsWithoutHome } from '../../utils/need-pause-sync';
import { openDirectionsInMaps } from '../../utils/open-in-maps';
import { ME_ID } from '../../utils/people-map-utils';
import { type PlaceSearchResult, searchAddresses } from '../../utils/place-search';
import {
  clusterPins,
  formatHereSince,
  formatLastHere,
  formatPlaceDistance,
  formatPlaceDuration,
  getPlacesToShow,
  getPlaceUses,
  pinSize,
  sortPlacesByDistance,
} from '../../utils/places-screen-utils';
import { getRemovePlaceMessage, removeSavedPlace } from '../../utils/remove-saved-place';
import { AddBehaviorFab } from '../home-screen/components/add-behavior-fab';
import { type MapButton, MapButtons } from './components/map-buttons';
import { PlaceCard } from './components/place-card';
import { PlaceEditor } from './components/place-editor';
import { PlaceList, type PlaceListItem } from './components/place-list';
import { PlacePinTarget } from './components/place-pin-target';
import { PlacesHeader } from './components/places-header';
import { PlacesMap } from './components/places-map';
import { PlacesSheet, SHEET_PEEK } from './components/places-sheet';
import type { PlacesMapCircle, PlacesMapHandle, PlacesMapPin, PlacesMapView } from './types';
import { usePlaceDraft } from './use-place-draft';
import { usePlaceSummaries } from './use-place-summaries';

/** From this width the list sits beside the map. */
const SIDE_BY_SIDE_WIDTH = 700;
const SIDE_PANEL_WIDTH = 350;
/** The sheet's rounded corners show map behind them. Not on web, where the map's credits sit on that edge. */
const SHEET_OVERLAP = Platform.OS === 'web' ? 0 : 22;
/** Below this the map is close enough that "Add place" means the middle of it. */
const CLOSE_METERS_PER_PX = 3;

export function PlacesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const places = useCuesStore(state => state.places);
  const cues = useCuesStore(state => state.cues);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const { now, weeks, sunlightOn } = usePlaceSummaries();
  const dayCutoffHour = useSettingsStore(state => state.dayCutoffHour);
  const hour12 = useSettingsStore(state => state.timeFormat === '12h');
  const { draft, changed, startNew, startEdit, change, move, clear } = usePlaceDraft();
  const keyboardVisible = useKeyboardVisible();

  const map = useRef<PlacesMapHandle>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [sheetHeight, setSheetHeight] = useState(SHEET_PEEK);
  const [view, setView] = useState<PlacesMapView | null>(null);
  const [userPoint, setUserPoint] = useState<GeoPoint | null>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const [query, setQuery] = useState<string>();
  const [addresses, setAddresses] = useState<PlaceSearchResult[]>();
  const [searching, setSearching] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  /** Once you've moved the map or picked something, a late location fix no longer moves it. */
  const touched = useRef(false);
  /** Set when a person's page opened this screen, to show or choose where they live. */
  const [asked] = useState(() => usePlacePickStore.getState().request);
  const picking = asked && asked.mode !== 'view' ? asked : null;
  const personName = picking?.me ? 'You' : picking?.personName || 'They';
  const theyLive = picking?.personName ? `${picking.personName} lives` : 'they live';
  const whereLives = picking?.me ? 'you live' : theyLive;

  const people = usePeopleStore(state => state.people);
  const self = usePeopleStore(state => state.selfProfile[0]);
  const labelOf = usePersonLabel();
  const [householdId, setHouseholdId] = useState<string>();
  const describeHome = (placeId: string) => {
    const residentIds = getResidentIds(placeId, people, self);
    const names = people.filter(person => residentIds.includes(person.id)).map(labelOf);
    return { text: describeResidents(names, residentIds.includes(ME_ID)), fillsSocial: names.length > 0 };
  };

  const selected = draft ? undefined : places.find(place => place.id === selectedId);
  const mode = draft ? 'edit' : selected ? 'place' : 'list';
  const wide = area.width >= SIDE_BY_SIDE_WIDTH;
  const mapBottom = wide || mode === 'list' ? SHEET_PEEK + insets.bottom : sheetHeight;

  useEffect(() => {
    getCurrentPoint()
      .then(setUserPoint)
      .catch(() => {});
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: fit when the map or your position arrives, not on edits
  useEffect(() => {
    if (mapReady && !touched.current) map.current?.fit(getPlacesToShow(places, userPoint));
  }, [mapReady, userPoint]);

  const hereStay = places.find(place => weeks.get(place.id)?.hereSince != null);
  const hereId = (hereStay ?? (userPoint ? findPlaceAtPoint(places, userPoint) : undefined))?.id;

  const items: PlaceListItem[] = useMemo(
    () =>
      sortPlacesByDistance(places, userPoint, hereId).map(place => {
        const week = weeks.get(place.id);
        const here = place.id === hereId;
        const since = week?.hereSince;
        const away = userPoint ? formatPlaceDistance(distanceMeters(userPoint, place)) : undefined;
        return {
          id: place.id,
          icon: getPlaceEmoji(place),
          name: place.name,
          detail: here
            ? `You're here${since ? ` since ${formatHereSince(since, now, dayCutoffHour, hour12)}` : ''}`
            : [away, place.address || `${place.radiusM} m`].filter(Boolean).join(' · '),
          value: !week ? 'Outside' : week.totalMin > 0 ? formatPlaceDuration(week.totalMin) : '–',
          isHome: place.isHome,
          here,
        };
      }),
    [places, userPoint, hereId, weeks, now, dayCutoffHour, hour12],
  );

  const byId = useMemo(() => new Map(places.map(place => [place.id, place])), [places]);
  const metersPerPx = view?.metersPerPx ?? 50;
  const clusters = useMemo(() => {
    const first = (place: SavedPlace) => Number(place.id === selected?.id) * 2 + Number(place.id === hereId);
    const shown = places.filter(place => place.id !== draft?.id).sort((a, b) => first(b) - first(a));
    return clusterPins(shown, metersPerPx, selected?.id);
  }, [places, draft?.id, selected?.id, hereId, metersPerPx]);

  const pins: PlacesMapPin[] = useMemo(() => {
    const max = Math.max(0, ...[...weeks.values()].map(week => week?.totalMin ?? 0));
    return clusters.map(({ items: group }) => {
      const place = group[0];
      const total = weeks.get(place.id)?.totalMin ?? 0;
      const grouped = group.length > 1;
      return {
        id: grouped ? `group:${group.map(item => item.id).join(',')}` : place.id,
        lat: place.lat,
        lng: place.lng,
        name: place.name,
        icon: getPlaceEmoji(place),
        value: total > 0 ? formatPlaceDuration(total) : undefined,
        size: grouped ? 38 : pinSize(total, max),
        color: weeks.get(place.id) ? Colors.cue.location : Colors.type.desirable,
        selected: place.id === selected?.id,
        count: group.length,
      };
    });
  }, [clusters, weeks, selected?.id]);

  const circles: PlacesMapCircle[] = useMemo(
    () =>
      places
        .filter(place => place.id !== draft?.id)
        .map(place => ({
          id: place.id,
          lat: place.lat,
          lng: place.lng,
          radiusM: place.radiusM,
          color: weeks.get(place.id) ? Colors.cue.location : Colors.type.desirable,
          selected: place.id === selected?.id,
        })),
    [places, draft?.id, weeks, selected?.id],
  );

  const closeSearch = useCallback(() => {
    setQuery(undefined);
    setAddresses(undefined);
  }, []);

  const pick = useCallback(
    (id: string) => {
      const place = useCuesStore.getState().places.find(item => item.id === id);
      if (!place) return;
      touched.current = true;
      closeSearch();
      setSelectedId(id);
      map.current?.focus(place, Math.max(300, place.radiusM * 8));
    },
    [closeSearch],
  );

  const pressPin = useCallback(
    (id: string) => {
      if (!id.startsWith('group:')) return pick(id);
      const group = id
        .slice('group:'.length)
        .split(',')
        .flatMap(item => byId.get(item) ?? []);
      const center = {
        lat: group.reduce((sum, place) => sum + place.lat, 0) / group.length,
        lng: group.reduce((sum, place) => sum + place.lng, 0) / group.length,
      };
      const spread = Math.max(...group.map(place => distanceMeters(center, place)));
      map.current?.focus(center, Math.max(60, spread * 5));
    },
    [byId, pick],
  );

  const addAt = useCallback(
    (point: GeoPoint, name?: string, address?: string) => {
      touched.current = true;
      closeSearch();
      setSelectedId(undefined);
      const owner = picking?.me ? 'Your' : picking?.personName ? `${picking.personName}'s` : 'Their';
      startNew(point, name || (picking ? `${owner} place` : ''), address);
      if (picking) change({ emoji: '🏡' });
      map.current?.focus(point, 160);
    },
    [closeSearch, startNew, change, picking],
  );

  const addPlace = () => {
    const centre = view && view.metersPerPx < CLOSE_METERS_PER_PX ? view.center : (userPoint ?? view?.center);
    if (centre) addAt(centre);
  };

  const editSelected = () => {
    if (!selected) return;
    startEdit(selected);
    map.current?.focus(selected, Math.max(160, selected.radiusM * 8));
  };

  const cancelEdit = useCallback(() => {
    if (draft?.id) setSelectedId(draft.id);
    clear();
  }, [draft?.id, clear]);

  const save = () => {
    if (!draft?.name.trim()) return;
    const input = {
      name: draft.name.trim(),
      emoji: draft.emoji.trim() || undefined,
      address: draft.address.trim() || undefined,
      lat: draft.point.lat,
      lng: draft.point.lng,
      radiusM: draft.radiusM,
      isHome: draft.isHome,
    };
    const { addPlace: add, updatePlace } = useCuesStore.getState();
    let id = draft.id;
    if (id) updatePlace(id, input);
    else id = add(input);
    resumeNeedsWithoutHome();
    clear();
    setSelectedId(id);
    if (picking) linkToPerson(id);
  };

  /** Hands the place back to the person's page that asked. */
  const linkToPerson = (placeId: string) => {
    if (!picking) return;
    usePlacePickStore.getState().setPicked({ token: picking.token, placeId });
    // The editor's state hasn't cleared yet, so tell the guard this close is wanted
    leave();
    navigation.goBack();
  };

  const remove = () => {
    const place = places.find(item => item.id === draft?.id);
    if (!place) return;
    Alert.alert('Delete location?', getRemovePlaceMessage(place), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeSavedPlace(place);
          clear();
          setSelectedId(undefined);
        },
      },
    ]);
  };

  const findAddresses = async (search = query) => {
    const text = search?.trim();
    if (!text) return;
    setSearching(true);
    try {
      setAddresses(await searchAddresses(text));
    } catch {
      Alert.alert('Search failed', 'Check your connection, or hold a spot on the map to add it.');
    } finally {
      setSearching(false);
    }
  };

  /** Back closes the editor, not the whole screen. */
  const closeEditor = useCallback(() => {
    if (changed) confirmDiscard(cancelEdit);
    else cancelEdit();
  }, [changed, cancelEdit]);
  const leave = useDiscardGuard(changed, mode === 'edit' ? cancelEdit : undefined);

  // biome-ignore lint/correctness/useExhaustiveDependencies: what the person's page asked for, once
  useEffect(() => {
    usePlacePickStore.getState().clearRequest();
    if (!asked) return;
    touched.current = true;
    if (asked.mode === 'view') setSelectedId(asked.placeId);
    else if (asked.mode === 'add') {
      if (asked.point) addAt(asked.point, '', asked.address);
      else {
        setQuery(asked.address ?? '');
        if (asked.address) findAddresses(asked.address);
      }
    }
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: move there when the map is ready, not on edits
  useEffect(() => {
    if (!mapReady || !asked) return;
    const target = draft?.point ?? places.find(place => place.id === asked.placeId) ?? asked.point;
    if (target) map.current?.focus(target, 300);
    else if (userPoint) map.current?.fit(getPlacesToShow(places, userPoint));
  }, [mapReady]);

  // The phone's Back closes the editor, card or search before leaving the screen
  useFocusEffect(
    useCallback(() => {
      if (mode === 'list' && query == null) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        if (mode === 'edit') closeEditor();
        else if (mode === 'place') setSelectedId(undefined);
        else closeSearch();
        return true;
      });
      return () => subscription.remove();
    }, [mode, query, closeEditor, closeSearch]),
  );

  const locate = async () => {
    const point = await getCurrentPoint().catch(() => null);
    if (!point) return Alert.alert('Location unavailable', 'Allow location access to see where you are.');
    setUserPoint(point);
    map.current?.focus(point, 500);
  };

  const buttons: MapButton[] = [
    ...(wide
      ? ([
          { label: 'Zoom in', icon: 'add', onPress: () => map.current?.zoomBy(1.8) },
          { label: 'Zoom out', icon: 'remove', onPress: () => map.current?.zoomBy(1 / 1.8) },
        ] satisfies MapButton[])
      : [
          {
            label: 'Show all nearby places',
            icon: 'scan-outline' as const,
            onPress: () => map.current?.fit(getPlacesToShow(places, userPoint)),
          },
        ]),
    { label: 'Go to where I am', icon: 'locate', onPress: locate },
  ];

  const bottomInset = wide ? 0 : insets.bottom;
  const panel =
    mode === 'edit' && draft ? (
      <PlaceEditor
        draft={draft}
        canSave={draft.name.trim() !== ''}
        bottomInset={bottomInset}
        onChange={change}
        onCancel={cancelEdit}
        onSave={save}
        onDelete={remove}
      />
    ) : selected ? (
      <PlaceCard
        place={selected}
        week={weeks.get(selected.id)}
        uses={getPlaceUses(selected.id, behaviors, cues, now)}
        sunlightOn={sunlightOn}
        hereSince={
          weeks.get(selected.id)?.hereSince
            ? formatHereSince(weeks.get(selected.id)!.hereSince!, now, dayCutoffHour, hour12)
            : undefined
        }
        lastHere={
          !weeks.get(selected.id)?.hereSince && weeks.get(selected.id)?.lastLeft
            ? formatLastHere(weeks.get(selected.id)!.lastLeft!, now)
            : undefined
        }
        bottomInset={bottomInset}
        onClose={() => setSelectedId(undefined)}
        onLogs={() => navigation.navigate('CueLogs', { cueRef: placeCueRef(selected.id) })}
        onEdit={editSelected}
        home={describeHome(selected.id)}
        // While a place is being chosen for someone, their page saves who lives where
        onHousehold={picking ? undefined : () => setHouseholdId(selected.id)}
        onDirections={() => openDirectionsInMaps(undefined, selected)}
        useLabel={`${personName} ${picking?.personName && !picking.me ? 'lives' : 'live'} here`}
        onUse={picking ? () => linkToPerson(selected.id) : undefined}
      />
    ) : (
      <PlaceList
        items={items}
        query={query ?? ''}
        addresses={addresses}
        searching={searching}
        bottomInset={bottomInset}
        onPick={pick}
        onPickAddress={result => addAt(result, '', result.label)}
        onSearchAddresses={() => findAddresses()}
      />
    );

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <PlacesHeader
        query={query}
        wide={wide}
        onQuery={next => {
          setQuery(next || (wide ? undefined : next));
          setAddresses(undefined);
          if (next && mode === 'place') setSelectedId(undefined);
        }}
        onSubmit={() => findAddresses()}
        onAdd={addPlace}
      />
      {picking && <Text style={styles.picking}>{`Where ${whereLives}: tap a saved place, or add one.`}</Text>}
      <View
        style={[styles.area, wide && styles.row]}
        onLayout={(event: LayoutChangeEvent) => setArea(event.nativeEvent.layout)}
      >
        {wide && <View style={styles.side}>{panel}</View>}
        <View style={styles.stage}>
          <View style={[styles.map, { bottom: wide ? 0 : Math.max(0, mapBottom - SHEET_OVERLAP) }]}>
            <PlacesMap
              ref={map}
              pins={pins}
              circles={circles}
              userPoint={userPoint}
              dimPins={mode === 'edit'}
              onReady={() => setMapReady(true)}
              onViewChange={next => {
                setView(next);
                if (!next.isGesture) return;
                touched.current = true;
                if (draft) move(next.center);
              }}
              onPinPress={id => {
                if (!draft) pressPin(id);
              }}
              onPress={() => {
                if (mode === 'place') setSelectedId(undefined);
              }}
              onLongPress={point => {
                if (!draft) addAt(point);
              }}
            />
            {draft && (
              <PlacePinTarget
                icon={draft.emoji || '📍'}
                radiusPx={Math.min(400, draft.radiusM / metersPerPx)}
              />
            )}
          </View>
          {mode !== 'edit' && (
            <MapButtons
              buttons={buttons}
              bottom={wide ? 34 : mapBottom + (mode === 'list' ? 74 : 12)}
            />
          )}
          {!wide && mode === 'list' && (
            <View
              style={[styles.fab, { bottom: mapBottom + 12 }]}
              pointerEvents="box-none"
            >
              <AddBehaviorFab
                label="Add place"
                collapsed={false}
                onPress={addPlace}
              />
            </View>
          )}
        </View>
        {!wide && area.height > 0 && (
          <PlacesSheet
            mode={mode === 'list' ? 'list' : 'content'}
            areaHeight={area.height}
            bottomInset={insets.bottom}
            docked={keyboardVisible && mode === 'edit'}
            expanded={query != null}
            onHeight={setSheetHeight}
          >
            {panel}
          </PlacesSheet>
        )}
      </View>
      {householdId ? (
        <HouseholdSheet
          placeId={householdId}
          onClose={() => setHouseholdId(undefined)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  area: { flex: 1 },
  row: { flexDirection: 'row' },
  picking: { color: Colors.text.light, fontSize: 13, paddingHorizontal: 16, paddingBottom: 8 },
  side: { width: SIDE_PANEL_WIDTH, paddingTop: 2 },
  stage: { flex: 1 },
  map: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  fab: { position: 'absolute', right: 12 },
});
