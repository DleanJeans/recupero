import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton } from '../../components/back-button';
import { Button } from '../../components/button';
import { EmojiPicker, type EmojiPickerHandle } from '../../components/emoji-picker';
import { PersonJournalMentions } from '../../components/journal/person-journal-mentions';
import { ContactLogDialog } from '../../components/needs/contact-log-dialog';
import { ContactTimerBar } from '../../components/needs/contact-timer-bar';
import { SafeAreaView } from '../../components/safe-area-view';
import { SidebarMenuButton } from '../../components/sidebar/sidebar-menu-button';
import { Text, TextInput } from '../../components/text';
import { wideContentStyle } from '../../components/wide-container';
import { useDiscardGuard, useFormChanged } from '../../hooks/use-discard-guard';
import { useMinuteTick } from '../../hooks/use-minute-tick';
import { useIsLandscape, useIsWide } from '../../hooks/use-wide-layout';
import { useCuesStore } from '../../store/cues-store';
import { EMPTY_PERSON, type PersonDraft, usePeopleStore } from '../../store/people-store';
import { type PlacePickRequest, usePlacePickStore } from '../../store/place-pick-store';
import { useSeenNamesStore } from '../../store/seen-names-store';
import { type DateFormat, useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import type { ContactKind, Person, SocialApp } from '../../types/person';
import { type MyTieEdit, NO_TIE_EDIT, planMyTie } from '../../utils/add-ties-utils';
import { Colors } from '../../utils/colors';
import { openDateTimePicker } from '../../utils/date-time-picker';
import { matchName } from '../../utils/name-tracking-sync';
import { ME_ID } from '../../utils/people-map-utils';
import {
  CONTACT_AMOUNTS,
  CONTACT_EMOJIS,
  CONTACT_LABELS,
  formatBirthdayHint,
  formatBirthdayInput,
  formatBirthdayTyping,
  formatDaysSince,
  getBirthdayPlaceholder,
  getDateLocale,
  getDaysSince,
  getLastContactTs,
  getNudgeDays,
  parseBirthday,
  parseBirthdayInput,
  toBirthday,
} from '../../utils/people-utils';
import { getProfileProgress, type ProfileItem } from '../../utils/profile-progress';
import { getNumberFor } from '../../utils/seen-name-utils';
import { collectSeenNames } from '../../utils/seen-names-sync';
import { NARROW_CONTENT_MAX } from '../../utils/wide-layout-utils';
import { LivesAtField } from './components/lives-at-field';
import { MyTieField } from './components/my-tie-field';
import { PersonChatTime } from './components/person-chat-time';
import { PersonGroups } from './components/person-groups';
import { PersonTies } from './components/person-ties';
import { PhoneField } from './components/phone-field';
import { PreferenceRows, type PreferenceRowsHandle } from './components/preference-rows';
import { ProfileProgress } from './components/profile-progress';
import { SocialRows, type SocialRowsHandle } from './components/social-rows';

const KINDS: ContactKind[] = ['in-person', 'call', 'message'];

type PersonRoute = NativeStackScreenProps<RootStackParamList, 'Person'>['route'];

/**
 * Add or edit one person: contact details, matching names and a quick "we talked" log. The id "me" is you: a
 * person like the others, but without the parts about keeping in touch, and you can't be deleted.
 */
export function PersonScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<PersonRoute>();
  const personId = route.params?.personId;
  const chatName = route.params?.chatName;
  const isMe = personId === ME_ID;
  const stored = usePeopleStore(state =>
    isMe ? state.selfProfile[0] : state.people.find(item => item.id === personId),
  );
  // Kept so the page doesn't change while it slides away after Delete
  const [opened] = useState(stored);
  const person = stored ?? opened;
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
  // A web link or reload can land here with nothing underneath
  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Social'));
  const addPerson = usePeopleStore(state => state.addPerson);
  const updatePerson = usePeopleStore(state => state.updatePerson);
  const removePerson = usePeopleStore(state => state.removePerson);
  const logContact = usePeopleStore(state => state.logContact);
  const contactTimer = usePeopleStore(state => state.contactTimer);
  const startContactTimer = usePeopleStore(state => state.startContactTimer);
  const clearContactTimer = usePeopleStore(state => state.clearContactTimer);
  const [timerEndTs, setTimerEndTs] = useState<number>();
  const contacts = usePeopleStore(state => state.contacts);
  const photo = route.params?.photo;
  const [draft, setDraft] = useState<PersonDraft>(
    person ? { ...person } : { ...EMPTY_PERSON, name: chatName ?? '', ...(photo ? { emoji: photo } : {}) },
  );
  const [nudgeText, setNudgeText] = useState(String(draft.nudgeDays));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingKind, setPendingKind] = useState<ContactKind>();
  const dateFormat = useSettingsStore(state => state.dateFormat);
  const dateLocale = useMemo(() => getDateLocale(dateFormat), [dateFormat]);
  // What is being typed. Without it, or once the date format changes, the field shows the draft's birthday.
  const [typedBirthday, setTypedBirthday] = useState<{ text: string; format: DateFormat }>();
  const birthdayText =
    typedBirthday?.format === dateFormat ? typedBirthday.text : formatBirthdayInput(draft.birthday, dateLocale);
  const birthdayValid = parseBirthdayInput(birthdayText, dateLocale) != null;
  const [myTie, setMyTie] = useState<MyTieEdit>(NO_TIE_EDIT);
  const leave = useDiscardGuard(useFormChanged([draft, nudgeText, birthdayValid ? '' : birthdayText, myTie]));
  const set = (patch: Partial<PersonDraft>) => setDraft(current => ({ ...current, ...patch }));

  const place = useCuesStore(state => state.places.find(item => item.id === draft.placeId));
  const picked = usePlacePickStore(state => state.picked);
  useEffect(() => {
    if (picked?.token !== route.key) return;
    setDraft(current => ({ ...current, placeId: picked.placeId }));
    usePlacePickStore.getState().setPicked(null);
  }, [picked, route.key]);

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

  const pickBirthday = () => {
    const parsed = parseBirthday(draft.birthday);
    openDateTimePicker({
      mode: 'date',
      title: 'Birthday',
      wheels: true,
      value: new Date(parsed?.year ?? 1995, (parsed?.month ?? 1) - 1, parsed?.day ?? 1),
      minimumDate: new Date(1900, 0, 1),
      maximumDate: new Date(),
      onPick: date => {
        const picked = toBirthday(date);
        set({ birthday: picked });
        setTypedBirthday(undefined);
      },
    });
  };

  const nudgeDays = getNudgeDays(nudgeText);
  // Your own profile needs no name: it shows as "You"
  const valid = (isMe || draft.name.trim().length > 0) && birthdayValid && nudgeDays != null;
  const last = person ? getLastContactTs(person.id, contacts) : undefined;
  const birthdayHint = formatBirthdayHint(draft.birthday, now);

  const saveMyTie = (id: string) => {
    const { ties, people, addTie, updateTie, removeTie } = usePeopleStore.getState();
    const nameOf = (other: string) => people.find(item => item.id === other)?.name ?? 'Someone';
    const { adds, updates, removes } = planMyTie(id, myTie, ties, contacts, now, nameOf);
    for (const tie of adds) addTie(tie);
    for (const change of updates) updateTie(change.id, change.draft);
    for (const tieId of removes) removeTie(tieId);
  };

  const save = () => {
    if (nudgeDays == null) return;
    const finished = { ...draft, birthday: draft.birthday.trim(), address: draft.address.trim(), nudgeDays };
    if (isMe) saveSelf(finished);
    else if (person) {
      updatePerson(person.id, finished);
      saveMyTie(person.id);
    } else {
      const id = addPerson(finished);
      if (id) saveMyTie(id);
      if (id && chatName)
        matchName({ kind: 'chat', name: chatName }, { type: 'person', personId: id }).catch(() => undefined);
    }
    leave();
    close();
  };

  const header = (
    <View style={[styles.header, column]}>
      <BackButton onPress={close} />
      <Text
        style={styles.title}
        numberOfLines={1}
      >
        {isMe ? 'You' : person ? person.name : personId ? 'Person' : 'Add a person'}
      </Text>
      <SidebarMenuButton spot="end" />
    </View>
  );

  if (personId && !person && !isMe) {
    return (
      <SafeAreaView style={styles.container}>
        {header}
        <Text style={[styles.missing, column]}>This person is no longer in your list.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      {header}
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
        {contact ? (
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
        {linkId && (contact || hasPeople) ? <PersonTies personId={linkId} /> : null}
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
            style={[styles.input, styles.flex]}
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
        <View style={styles.field}>
          <Text style={[styles.label, !birthdayValid && styles.invalid]}>
            {`BIRTHDAY${birthdayHint ? ` · ${birthdayHint}` : ''}`}
          </Text>
          <View style={styles.addressRow}>
            <TextInput
              ref={birthdayInput}
              style={[styles.input, styles.flex, !birthdayValid && styles.invalidInput]}
              value={birthdayText}
              onChangeText={typed => {
                const text = formatBirthdayTyping(typed, dateLocale);
                setTypedBirthday({ text, format: dateFormat });
                const stored = parseBirthdayInput(text, dateLocale);
                if (stored != null) set({ birthday: stored });
              }}
              placeholder={getBirthdayPlaceholder(dateLocale)}
              placeholderTextColor={Colors.text.faint}
              keyboardType="number-pad"
            />
            <Button
              variant="icon"
              onPress={pickBirthday}
              accessibilityLabel="Open calendar"
            >
              <Ionicons
                name="calendar-outline"
                size={22}
                color={Colors.text.secondary}
              />
            </Button>
          </View>
        </View>
        <LivesAtField
          place={place}
          address={draft.address}
          onAdd={() => openPlaces({ mode: 'add' })}
          onChoose={() => openPlaces({ mode: 'choose' })}
          onSaveAddress={saveAddressAsPlace}
          onRemoveAddress={() => set({ address: '', lat: undefined, lng: undefined })}
          onOpen={() => openPlaces({ mode: 'view', placeId: draft.placeId })}
          onUnlink={() => set({ placeId: undefined })}
        />
        <PreferenceRows
          value={draft.preferences}
          onChange={preferences => set({ preferences })}
        />
        {isMe ? null : (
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
      <KeyboardStickyView offset={{ opened: insets.bottom }}>
        <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
          <View style={[styles.actions, column]}>
            {contact ? (
              <Button
                onPress={() => {
                  if (!confirmDelete) return setConfirmDelete(true);
                  removePerson(contact.id);
                  leave();
                  close();
                }}
              >
                {confirmDelete ? 'Tap again to delete' : 'Delete'}
              </Button>
            ) : null}
            <View style={styles.flex} />
            <Button
              variant="primary"
              disabled={!valid}
              onPress={save}
              style={styles.save}
            >
              Save
            </Button>
          </View>
        </View>
      </KeyboardStickyView>
      {contact && contactTimer?.personId === contact.id && timerEndTs != null ? (
        <ContactLogDialog
          personName={contact.name}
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
          personName={contact.name}
          kind={pendingKind}
          onClose={() => setPendingKind(undefined)}
          onConfirm={(startTs, endTs) => {
            logContact(contact.id, pendingKind, endTs, 'manual', startTs);
            setPendingKind(undefined);
          }}
        />
      ) : null}
    </SafeAreaView>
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
  field: { gap: 4 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  invalid: { color: Colors.type.undesirable },
  input: {
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  invalidInput: { borderWidth: 1, borderColor: Colors.type.undesirable },
  nameRow: { flexDirection: 'row', gap: 8 },
  emojiInput: { height: 46, borderRadius: 10 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
