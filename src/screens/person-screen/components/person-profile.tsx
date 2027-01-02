import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../../../components/back-button';
import { Button } from '../../../components/button';
import { EmojiPicker, type EmojiPickerHandle } from '../../../components/emoji-picker';
import { PersonJournalMentions } from '../../../components/journal/person-journal-mentions';
import { ContactLogDialog } from '../../../components/needs/contact-log-dialog';
import { ContactTimerBar } from '../../../components/needs/contact-timer-bar';
import { AddTiesScreen } from '../../../components/people/add-ties-screen';
import { HouseholdSheet } from '../../../components/people/household-sheet';
import { PillTabs } from '../../../components/pill-tabs';
import { SafeAreaView } from '../../../components/safe-area-view';
import { SidebarMenuButton } from '../../../components/sidebar/sidebar-menu-button';
import { Text, TextInput } from '../../../components/text';
import { wideContentStyle } from '../../../components/wide-container';
import { useDiscardGuard, useFormChanged } from '../../../hooks/use-discard-guard';
import { useMinuteTick } from '../../../hooks/use-minute-tick';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { useTypedDate } from '../../../hooks/use-typed-date';
import { useIsLandscape, useIsWide } from '../../../hooks/use-wide-layout';
import { useCuesStore } from '../../../store/cues-store';
import { useMapPanelStore } from '../../../store/map-panel-store';
import { EMPTY_PERSON, type PersonDraft, usePeopleStore } from '../../../store/people-store';
import { type PlacePickRequest, usePlacePickStore } from '../../../store/place-pick-store';
import { useSeenNamesStore } from '../../../store/seen-names-store';
import type { RootStackParamList } from '../../../types/navigation';
import type { ContactKind, Person, SocialApp } from '../../../types/person';
import { type MyTieEdit, NO_TIE_EDIT, planFilling, planMyTie } from '../../../utils/add-ties-utils';
import { Colors } from '../../../utils/colors';
import { describeMissing } from '../../../utils/missing-relatives';
import { matchName } from '../../../utils/name-tracking-sync';
import { findMissingSpot, getMapGroups, ME_ID, type MissingSpot } from '../../../utils/people-map-utils';
import {
  CONTACT_AMOUNTS,
  CONTACT_EMOJIS,
  CONTACT_LABELS,
  formatBirthdayHint,
  formatDaysSince,
  getDaysSince,
  getLastContactTs,
  getNudgeDays,
} from '../../../utils/people-utils';
import { getDeathDateProblem } from '../../../utils/person-life-utils';
import { getProfileProgress, type ProfileItem } from '../../../utils/profile-progress';
import { getNumberFor } from '../../../utils/seen-name-utils';
import { collectSeenNames } from '../../../utils/seen-names-sync';
import { NARROW_CONTENT_MAX } from '../../../utils/wide-layout-utils';
import { DateField } from './date-field';
import { DeceasedField } from './deceased-field';
import { LivesAtField } from './lives-at-field';
import { MyTieField } from './my-tie-field';
import { NationalityField } from './nationality-field';
import { PersonChatTime } from './person-chat-time';
import { PersonGroups } from './person-groups';
import { PersonTies } from './person-ties';
import { PhoneField } from './phone-field';
import { PreferenceRows, type PreferenceRowsHandle } from './preference-rows';
import { ProfileProgress } from './profile-progress';
import { SocialRows, type SocialRowsHandle } from './social-rows';

const KINDS: ContactKind[] = ['in-person', 'call', 'message'];
export type ProfileTab = 'profile' | 'ties';
const TABS: { value: ProfileTab; label: string }[] = [
  { value: 'profile', label: 'Profile' },
  { value: 'ties', label: 'Ties' },
];

interface PersonProfileProps {
  personId?: string;
  /** A chat name to start a new person from, matched to them on Save. */
  chatName?: string;
  /** A shared picture to start a new person with. */
  photo?: string;
  /** A dashed person on the family tree to add someone in the place of. */
  missingId?: string;
  /** The tab to open on, when it isn't Profile. */
  initialTab?: ProfileTab;
  /** Beside the Map on web: a panel with its own Back, no screen header or safe area. */
  panel?: boolean;
  /** Closes the profile: Back, and after Save or Delete. */
  onClose: () => void;
}

/**
 * Add or edit one person: contact details, matching names and a quick "we talked" log. The id "me" is you: a
 * person like the others, but without the parts about keeping in touch, and you can't be deleted.
 */
export function PersonProfile({
  personId,
  chatName,
  photo,
  missingId,
  initialTab,
  panel,
  onClose,
}: PersonProfileProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  // The screen this is on: Person itself, or Social for the panel beside the Map
  const route = useRoute();
  const isMe = personId === ME_ID;
  const stored = usePeopleStore(state =>
    isMe ? state.selfProfile[0] : state.people.find(item => item.id === personId),
  );
  // Kept so the page doesn't change while it slides away after Delete
  const [opened] = useState(stored);
  const person = stored ?? opened;
  const labelOf = usePersonLabel();
  const [newTitle] = useState(() => {
    const { people } = usePeopleStore.getState();
    const spot = missingId ? readMissingSpot(missingId) : undefined;
    if (!spot) return 'Add a person';
    return `Add ${describeMissing(spot.person, id => {
      const child = people.find(item => item.id === id);
      return child && labelOf(child);
    })}`;
  });
  // Someone you keep in touch with, as opposed to yourself or a person not saved yet
  const contact = isMe ? undefined : person;
  // Ties and groups save by themselves, so your own are there before your profile is
  const linkId = isMe ? ME_ID : person?.id;
  const saveSelf = usePeopleStore(state => state.saveSelf);
  const hasPeople = usePeopleStore(state => state.people.length > 0);
  const now = useMinuteTick();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const landscape = useIsLandscape();
  const column = wideContentStyle(wide, NARROW_CONTENT_MAX, landscape);
  const addPerson = usePeopleStore(state => state.addPerson);
  const updatePerson = usePeopleStore(state => state.updatePerson);
  const removePerson = usePeopleStore(state => state.removePerson);
  const logContact = usePeopleStore(state => state.logContact);
  const contactTimer = usePeopleStore(state => state.contactTimer);
  const startContactTimer = usePeopleStore(state => state.startContactTimer);
  const clearContactTimer = usePeopleStore(state => state.clearContactTimer);
  const [timerEndTs, setTimerEndTs] = useState<number>();
  const contacts = usePeopleStore(state => state.contacts);
  const [draft, setDraft] = useState<PersonDraft>(
    person ? { ...person } : { ...EMPTY_PERSON, name: chatName ?? '', ...(photo ? { emoji: photo } : {}) },
  );
  const [nudgeText, setNudgeText] = useState(String(draft.nudgeDays));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingKind, setPendingKind] = useState<ContactKind>();
  const set = (patch: Partial<PersonDraft>) => setDraft(current => ({ ...current, ...patch }));
  const birthday = useTypedDate(draft.birthday, date => set({ birthday: date }));
  const deceased = !isMe && !!draft.deceased;
  const deathDate = draft.deathDate ?? '';
  const death = useTypedDate(deathDate, date => set({ deathDate: date }));
  const deathProblem = getDeathDateProblem(deathDate, draft.birthday, now);
  const [myTie, setMyTie] = useState<MyTieEdit>(NO_TIE_EDIT);
  const dirty = useFormChanged([
    draft,
    nudgeText,
    birthday.valid ? '' : birthday.text,
    death.valid ? '' : death.text,
    myTie,
  ]);
  const leave = useDiscardGuard(dirty);
  // The panel can also be left without closing a screen (another person, another tab), which asks too
  useEffect(() => {
    if (!panel) return;
    useMapPanelStore.getState().setDirty('profile', dirty);
    return () => useMapPanelStore.getState().setDirty('profile', false);
  }, [panel, dirty]);
  const back = panel ? () => useMapPanelStore.getState().leave(onClose) : onClose;

  const place = useCuesStore(state => state.places.find(item => item.id === draft.placeId));
  const picked = usePlacePickStore(state => state.picked);
  useEffect(() => {
    if (picked?.token !== route.key) return;
    setDraft(current => ({ ...current, placeId: picked.placeId }));
    usePlacePickStore.getState().setPicked(null);
  }, [picked, route.key]);

  // Places can change who lives where while this page is open
  const storedPlaceId = person?.placeId;
  const seenPlaceId = useRef(storedPlaceId);
  useEffect(() => {
    if (seenPlaceId.current === storedPlaceId) return;
    seenPlaceId.current = storedPlaceId;
    setDraft(current => ({ ...current, placeId: storedPlaceId }));
  }, [storedPlaceId]);
  const [householdOpen, setHouseholdOpen] = useState(false);
  const [tab, setTab] = useState<ProfileTab>(initialTab ?? 'profile');
  const [addingTies, setAddingTies] = useState(false);
  // Your own ties show once there is someone to tie you to
  const hasTiesTab = !!linkId && (!!contact || hasPeople);
  const onTies = hasTiesTab && tab === 'ties';
  const pickTab = (next: ProfileTab) => {
    Keyboard.dismiss();
    setTab(next);
  };

  const openPlaces = (request: Omit<PlacePickRequest, 'personName' | 'token'>) => {
    usePlacePickStore.getState().ask({ ...request, me: isMe, personName: draft.name.trim(), token: route.key });
    navigation.push('SavedPlaces');
  };

  const saveAddressAsPlace = () =>
    openPlaces({
      mode: 'add',
      address: draft.address.trim(),
      point: draft.lat != null && draft.lng != null ? { lat: draft.lat, lng: draft.lng } : undefined,
    });

  useEffect(() => {
    collectSeenNames().catch(() => undefined);
  }, []);
  const [filledPhone, setFilledPhone] = useState<string>();
  // Picking a WhatsApp name brings its number along. A number already there is left alone.
  const fillPhone = (app: SocialApp, name: string) => {
    if (app !== 'whatsapp' || draft.phone.trim()) return;
    const phone = getNumberFor(name, useSeenNamesStore.getState().numbers);
    if (!phone) return;
    setFilledPhone(phone);
    set({ phone });
  };

  const photoPicker = useRef<EmojiPickerHandle>(null);
  const socialRows = useRef<SocialRowsHandle>(null);
  const phoneInput = useRef<RNTextInput>(null);
  const birthdayInput = useRef<RNTextInput>(null);
  const preferenceRows = useRef<PreferenceRowsHandle>(null);
  const fillIn = (item: ProfileItem) => {
    if (item === 'photo') photoPicker.current?.open();
    else if (item === 'nickname') socialRows.current?.fill();
    else if (item === 'phone') phoneInput.current?.focus();
    else if (item === 'birthday') birthdayInput.current?.focus();
    else if (item === 'preferences') preferenceRows.current?.fill();
    else if (draft.address) saveAddressAsPlace();
    else openPlaces({ mode: 'add' });
  };

  // Hidden for someone who has died, so what's typed there can't hold up Save
  const nudgeDays = getNudgeDays(nudgeText) ?? (deceased ? draft.nudgeDays : undefined);
  // Your own profile needs no name: it shows as "You"
  const valid =
    (isMe || draft.name.trim().length > 0) &&
    birthday.valid &&
    (!deceased || (death.valid && !deathProblem)) &&
    nudgeDays != null;
  const last = person ? getLastContactTs(person.id, contacts) : undefined;
  const birthdayHint = deceased ? undefined : formatBirthdayHint(draft.birthday, now);

  const saveMyTie = (id: string) => {
    const { ties, people, addTie, updateTie, removeTie } = usePeopleStore.getState();
    const nameOf = (other: string) => people.find(item => item.id === other)?.name ?? 'Someone';
    const { adds, updates, removes } = planMyTie(id, myTie, ties, contacts, now, nameOf);
    for (const tie of adds) addTie(tie);
    for (const change of updates) updateTie(change.id, change.draft);
    for (const tieId of removes) removeTie(tieId);
  };

  /** Ties them to the family of the dashed person they were added for. */
  const fillMissing = (spot: MissingSpot, id: string) => {
    const { ties, addTie, updateTie, toggleGroupMember } = usePeopleStore.getState();
    const { adds, updates } = planFilling(spot, id, ties, contacts, now);
    for (const tie of adds) addTie(tie);
    for (const change of updates) updateTie(change.id, change.draft);
    if (spot.groupId) toggleGroupMember(spot.groupId, id);
  };

  const save = () => {
    if (nudgeDays == null) return;
    const finished = {
      ...draft,
      birthday: draft.birthday.trim(),
      address: draft.address.trim(),
      nudgeDays,
      nationality: draft.nationality?.trim() ?? '',
      // Written even when off, so a copy of them from another device can't switch it back on
      deceased,
      deathDate: deceased ? deathDate : '',
    };
    if (isMe) saveSelf(finished);
    else if (person) {
      updatePerson(person.id, finished);
      saveMyTie(person.id);
    } else {
      // Before their own tie to you is saved, which can change who is missing
      const spot = missingId ? readMissingSpot(missingId) : undefined;
      const id = addPerson(finished);
      if (id) {
        saveMyTie(id);
        if (spot) fillMissing(spot, id);
      }
      if (id && chatName)
        matchName({ kind: 'chat', name: chatName }, { type: 'person', personId: id }).catch(() => undefined);
    }
    leave();
    onClose();
  };

  const header = (
    <View style={[styles.header, column]}>
      {panel ? (
        <Button
          variant="icon"
          onPress={back}
          accessibilityLabel="Back"
        >
          <Ionicons
            name="chevron-back"
            size={28}
            color={Colors.text.primary}
          />
        </Button>
      ) : (
        // On the Social screen this would turn into the ☰ button, so the panel has its own above
        <BackButton onPress={back} />
      )}
      <Text
        style={styles.title}
        numberOfLines={1}
      >
        {isMe ? 'You' : person ? labelOf(person) : personId ? 'Person' : newTitle}
      </Text>
      {panel ? null : <SidebarMenuButton spot="end" />}
    </View>
  );

  if (personId && !person && !isMe) {
    return (
      <SafeAreaView
        style={styles.container}
        edges={panel ? [] : undefined}
      >
        {header}
        <Text style={[styles.missing, column]}>This person is no longer in your list.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.container}
      // The Social screen around the panel already keeps clear of the screen's edges
      edges={panel ? [] : ['top', 'left', 'right']}
    >
      {header}
      {hasTiesTab ? (
        <View style={column}>
          <PillTabs
            options={TABS}
            value={tab}
            onChange={value => pickTab(value as ProfileTab)}
          />
        </View>
      ) : null}
      {onTies && linkId ? (
        <PersonTies
          personId={linkId}
          column={column}
        />
      ) : null}
      {/* Hidden rather than closed under Ties, so what is typed there stays. The View is what hides: on web the
          scroll view's own box kept half the screen */}
      <View style={[styles.flex, onTies && styles.hidden]}>
        <KeyboardAwareScrollView
          style={styles.flex}
          contentContainerStyle={[styles.form, column]}
          keyboardShouldPersistTaps="handled"
          // Keeps the focused field above the Save bar that rides on the keyboard
          bottomOffset={FOOTER_HEIGHT + 16}
        >
          <ProfileProgress
            progress={getProfileProgress(draft, place != null)}
            onFill={fillIn}
          />
          {contact && (!deceased || contactTimer?.personId === contact.id) ? (
            <>
              <Text style={styles.label}>
                {`LAST CONTACT · ${last == null ? 'never' : formatDaysSince(getDaysSince(last, now))}`}
              </Text>
              <View style={styles.kinds}>
                {KINDS.map(kind => (
                  <View
                    key={kind}
                    style={styles.kindColumn}
                  >
                    <Pressable
                      style={({ pressed }) => [styles.kind, pressed && styles.pressed]}
                      onPress={() => setPendingKind(kind)}
                      accessibilityRole="button"
                      accessibilityLabel={`${CONTACT_LABELS[kind]}, adds ${CONTACT_AMOUNTS[kind]} percent`}
                    >
                      <Text style={styles.kindEmoji}>{CONTACT_EMOJIS[kind]}</Text>
                      <Text
                        style={styles.kindLabel}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.7}
                      >
                        {CONTACT_LABELS[kind]}
                      </Text>
                      <Text style={styles.kindAmount}>{`+${CONTACT_AMOUNTS[kind]}%`}</Text>
                    </Pressable>
                    {contactTimer == null ? (
                      <Pressable
                        style={({ pressed }) => [styles.timerStart, pressed && styles.pressed]}
                        onPress={() => startContactTimer(contact.id, kind)}
                        accessibilityRole="button"
                        accessibilityLabel={`Start ${CONTACT_LABELS[kind]} timer`}
                      >
                        <Ionicons
                          name="timer-outline"
                          size={14}
                          color={Colors.type.desirable}
                        />
                        <Text
                          style={styles.timerStartText}
                          numberOfLines={1}
                        >
                          Timer
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </View>
              {contactTimer?.personId === contact.id ? (
                <ContactTimerBar
                  timer={contactTimer}
                  onStop={setTimerEndTs}
                  onDiscard={clearContactTimer}
                />
              ) : null}
            </>
          ) : null}

          {contact ? <PersonChatTime personId={contact.id} /> : null}
          {contact ? <PersonJournalMentions personId={contact.id} /> : null}
          {linkId ? <PersonGroups personId={linkId} /> : null}

          <View style={styles.nameRow}>
            <EmojiPicker
              ref={photoPicker}
              value={draft.emoji}
              onChangeText={emoji => set({ emoji: emoji || '🧑' })}
              nameHint={draft.name}
              style={styles.emojiInput}
              forPhoto
            />
            <TextInput
              style={[styles.input, styles.nameInput]}
              value={draft.name}
              onChangeText={name => set({ name })}
              placeholder={isMe ? 'Your name' : 'Name'}
              placeholderTextColor={Colors.text.faint}
              autoFocus={!person && !isMe}
            />
          </View>
          {isMe ? null : (
            <MyTieField
              personId={person?.id}
              name={draft.name.trim()}
              value={myTie}
              onChange={setMyTie}
            />
          )}
          <SocialRows
            ref={socialRows}
            value={draft}
            onChange={set}
            personId={linkId}
            onPickName={fillPhone}
          />
          <PhoneField
            inputRef={phoneInput}
            value={draft.phone}
            onChange={phone => set({ phone })}
            fromWhatsApp={filledPhone != null && filledPhone === draft.phone}
          />
          <DateField
            inputRef={birthdayInput}
            label={`BIRTHDAY${birthdayHint ? ` · ${birthdayHint}` : ''}`}
            title="Birthday"
            typed={birthday}
            stored={draft.birthday}
            start={new Date(1995, 0, 1)}
            onChange={date => set({ birthday: date })}
          />
          <NationalityField
            value={draft.nationality ?? ''}
            onChange={nationality => set({ nationality })}
          />
          {isMe ? null : (
            <DeceasedField
              deceased={deceased}
              deathDate={deathDate}
              nationality={draft.nationality ?? ''}
              typed={death}
              problem={deathProblem}
              onToggle={() => set({ deceased: !deceased })}
              onChangeDate={date => set({ deathDate: date })}
            />
          )}
          <LivesAtField
            place={place}
            address={draft.address}
            onAdd={() => openPlaces({ mode: 'add' })}
            onChoose={() => openPlaces({ mode: 'choose' })}
            onSaveAddress={saveAddressAsPlace}
            onRemoveAddress={() => set({ address: '', lat: undefined, lng: undefined })}
            onOpen={() => openPlaces({ mode: 'view', placeId: draft.placeId })}
            onUnlink={() => set({ placeId: '' })}
            onHousehold={() => setHouseholdOpen(true)}
          />
          <PreferenceRows
            value={draft.preferences}
            onChange={preferences => set({ preferences })}
          />
          {isMe || deceased ? null : (
            <View style={styles.nudgeRow}>
              <Text style={styles.nudgeLabel}>Turns red after</Text>
              <TextInput
                style={[styles.input, styles.nudgeInput]}
                value={nudgeText}
                onChangeText={setNudgeText}
                keyboardType="number-pad"
              />
              <Text style={styles.nudgeLabel}>days</Text>
            </View>
          )}
        </KeyboardAwareScrollView>
      </View>
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
          <View style={[styles.actions, column]}>
            {contact && !onTies ? (
              <Button
                onPress={() => {
                  if (!confirmDelete) return setConfirmDelete(true);
                  removePerson(contact.id);
                  leave();
                  onClose();
                }}
              >
                {confirmDelete ? 'Tap again to delete' : 'Delete'}
              </Button>
            ) : null}
            {onTies && linkId ? (
              <Button
                variant="secondary"
                style={styles.flex}
                onPress={() => (panel ? useMapPanelStore.getState().openAdd(linkId) : setAddingTies(true))}
              >
                Add ties
              </Button>
            ) : (
              <View style={styles.flex} />
            )}
            {/* Ties save by themselves: Save is only there for something changed on the Profile tab */}
            {onTies && !dirty ? null : (
              <Button
                variant="primary"
                disabled={!valid}
                onPress={save}
                style={styles.save}
              >
                Save
              </Button>
            )}
          </View>
        </View>
      </KeyboardStickyView>
      {contact && contactTimer?.personId === contact.id && timerEndTs != null ? (
        <ContactLogDialog
          personName={labelOf(contact)}
          kind={contactTimer.kind}
          initialStartTs={contactTimer.startTs}
          initialEndTs={timerEndTs}
          onClose={() => setTimerEndTs(undefined)}
          onConfirm={(startTs, endTs) => {
            logContact(contact.id, contactTimer.kind, endTs, 'manual', startTs);
            clearContactTimer();
            setTimerEndTs(undefined);
          }}
        />
      ) : null}
      {contact && pendingKind ? (
        <ContactLogDialog
          personName={labelOf(contact)}
          kind={pendingKind}
          onClose={() => setPendingKind(undefined)}
          onConfirm={(startTs, endTs) => {
            logContact(contact.id, pendingKind, endTs, 'manual', startTs);
            setPendingKind(undefined);
          }}
        />
      ) : null}
      {addingTies && linkId ? (
        <AddTiesScreen
          anchorId={linkId}
          onClose={() => setAddingTies(false)}
        />
      ) : null}
      {householdOpen && draft.placeId ? (
        <HouseholdSheet
          placeId={draft.placeId}
          exceptId={linkId ?? 'new'}
          onClose={() => setHouseholdOpen(false)}
        />
      ) : null}
    </SafeAreaView>
  );
}

function readMissingSpot(missingId: string) {
  const { groups, people, ties } = usePeopleStore.getState();
  return findMissingSpot(
    missingId,
    getMapGroups(
      groups,
      people.map(person => person.id),
    ),
    ties,
  );
}

/** The Delete / Save bar, without the system nav bar's inset. */
const FOOTER_HEIGHT = 65;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 8 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 20, fontWeight: '700' },
  missing: { color: Colors.text.muted, fontSize: 14, padding: 16 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: Colors.bg.primary,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  save: { minWidth: 120 },
  form: { gap: 10, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24 },
  flex: { flex: 1 },
  hidden: { display: 'none' },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  input: {
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  nameRow: { flexDirection: 'row', gap: 8 },
  // A web input has a width of its own, which ran past the narrow panel beside the Map
  nameInput: { flex: 1, minWidth: 0 },
  emojiInput: { height: 46, borderRadius: 10 },
  kinds: { flexDirection: 'row', gap: 8 },
  kindColumn: { flex: 1, gap: 4 },
  timerStart: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.bg.input,
  },
  timerStartText: { color: Colors.type.desirable, fontSize: 12, fontWeight: '600' },
  kind: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: Colors.bg.input,
  },
  pressed: { opacity: 0.6 },
  kindEmoji: { fontSize: 20 },
  kindLabel: { color: Colors.text.primary, fontSize: 12, fontWeight: '600', maxWidth: '100%' },
  kindAmount: { color: Colors.type.desirable, fontSize: 11, fontWeight: '700' },
  dateText: { color: Colors.text.primary, fontSize: 15 },
  datePlaceholder: { color: Colors.text.faint, fontSize: 15 },
  nudgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nudgeLabel: { color: Colors.text.light, fontSize: 13 },
  nudgeInput: { width: 64, textAlign: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
