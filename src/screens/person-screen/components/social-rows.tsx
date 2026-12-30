import { Ionicons } from '@expo/vector-icons';
import React, { useImperativeHandle, useRef, useState } from 'react';
import { Pressable, type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { SheetDialog } from '../../../components/sheet-dialog';
import { SocialIcon } from '../../../components/social-icon';
import { Text, TextInput } from '../../../components/text';
import { usePeopleStore } from '../../../store/people-store';
import { useSeenNamesStore } from '../../../store/seen-names-store';
import type { Person, SocialApp, SocialName } from '../../../types/person';
import { Colors } from '../../../utils/colors';
import { formatDaysSince, getDaysSince } from '../../../utils/people-utils';
import { getNameChoices } from '../../../utils/seen-name-utils';
import { canReadChatNames, collectSeenNames } from '../../../utils/seen-names-sync';
import {
  fromSocialRows,
  getSocialApp,
  SOCIAL_APPS,
  type SocialRow,
  type SocialRowApp,
  toSocialRows,
} from '../../../utils/social-name-utils';
import { SeenNameSheet } from './seen-name-sheet';

interface SocialRowsProps {
  /** The person's names when the page opened. */
  value: Pick<Person, 'nicknames' | 'socials'>;
  onChange: (names: { nicknames: string; socials: SocialName[] }) => void;
  /** A name taken from the list of names read on this phone. */
  onPickName?: (app: SocialApp, name: string) => void;
  personId?: string;
  ref?: React.Ref<SocialRowsHandle>;
}

export interface SocialRowsHandle {
  /** Puts the keyboard in an empty row, adding a nickname if there is none. */
  fill: () => void;
}

type KeyedRow = SocialRow & { key: number };

const seenAgo = (at: number) => {
  const days = getDaysSince(at, Date.now());
  return days === 0 ? 'today' : `${formatDaysSince(days)} ago`;
};

/** Nicknames and names on social apps, one row each. */
export function SocialRows({ value, onChange, onPickName, personId, ref }: SocialRowsProps) {
  const inputs = useRef(new Map<number, RNTextInput | null>());
  const nextKey = useRef(0);
  const [rows, setRows] = useState<KeyedRow[]>(() =>
    toSocialRows(value).map(row => ({ ...row, key: nextKey.current++ })),
  );
  /** The row whose app is being picked, or 'new' for a row being added. */
  const [picking, setPicking] = useState<number | 'new'>();
  const [listing, setListing] = useState<number>();
  /** The row just added, which takes the keyboard. */
  const [added, setAdded] = useState<number>();
  const seen = useSeenNamesStore(state => state.names);
  const people = usePeopleStore(state => state.people);

  const update = (next: KeyedRow[]) => {
    setRows(next);
    onChange(fromSocialRows(next));
  };
  const patch = (key: number, changes: Partial<SocialRow>) =>
    update(rows.map(row => (row.key === key ? { ...row, ...changes } : row)));
  const add = (app: SocialRowApp) => {
    const key = nextKey.current++;
    setAdded(key);
    update([...rows, { app, name: '', key }]);
  };
  useImperativeHandle(ref, () => ({
    fill: () => {
      const empty = rows.find(row => !row.name.trim());
      if (empty) inputs.current.get(empty.key)?.focus();
      else add('nickname');
    },
  }));

  /** Apps with a list: on the phone always (it may still be empty), elsewhere only once it has names. */
  const hasList = (app: SocialRowApp) =>
    getSocialApp(app).packages != null && (canReadChatNames() || seen.some(item => item.app === app));
  const listRow = rows.find(row => row.key === listing);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>ALSO KNOWN AS</Text>
      {rows.map(row => (
        <View
          key={row.key}
          style={styles.row}
        >
          <Pressable
            style={({ pressed }) => [styles.app, pressed && styles.pressed]}
            onPress={() => setPicking(row.key)}
            accessibilityRole="button"
            accessibilityLabel={`App: ${getSocialApp(row.app).label}`}
          >
            <SocialIcon app={row.app} />
          </Pressable>
          <TextInput
            ref={input => {
              inputs.current.set(row.key, input);
            }}
            style={styles.input}
            value={row.name}
            onChangeText={name => patch(row.key, { name })}
            placeholder={row.app === 'nickname' ? 'Nickname' : `Name on ${getSocialApp(row.app).label}`}
            placeholderTextColor={Colors.text.faint}
            autoFocus={row.key === added}
            autoCorrect={false}
          />
          {hasList(row.app) ? (
            <Button
              variant="icon"
              onPress={() => {
                setListing(row.key);
                collectSeenNames().catch(() => undefined);
              }}
              accessibilityLabel={`Fill from ${getSocialApp(row.app).label}`}
            >
              <Ionicons
                name="list"
                size={20}
                color={Colors.text.secondary}
              />
            </Button>
          ) : null}
          <Button
            variant="icon"
            onPress={() => update(rows.filter(item => item.key !== row.key))}
            accessibilityLabel="Remove row"
          >
            <Ionicons
              name="close"
              size={20}
              color={Colors.text.muted}
            />
          </Button>
        </View>
      ))}
      <Button onPress={() => setPicking('new')}>+ Add</Button>
      {picking != null ? (
        <SheetDialog
          title="Where is this name from?"
          onClose={() => setPicking(undefined)}
        >
          <View style={styles.grid}>
            {SOCIAL_APPS.map(app => (
              <Pressable
                key={app.id}
                style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
                onPress={() => {
                  if (picking === 'new') add(app.id);
                  else patch(picking, { app: app.id });
                  setPicking(undefined);
                }}
                accessibilityRole="button"
              >
                <SocialIcon app={app.id} />
                <Text
                  style={styles.choiceText}
                  numberOfLines={1}
                >
                  {app.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </SheetDialog>
      ) : null}
      {listRow && listRow.app !== 'nickname' ? (
        <SeenNameSheet
          title={`Names from ${getSocialApp(listRow.app).label}`}
          choices={getNameChoices(seen, listRow.app, people, personId).map(item => ({
            value: item.name,
            detail: `${item.source === 'screen' ? 'Chat opened' : 'Notification'} · ${seenAgo(item.at)}`,
          }))}
          emptyText="No names yet. They're saved as that app sends notifications, and as you open WhatsApp or Messenger chats with them turned on in Settings, Tracking."
          onPick={name => {
            const app = listRow.app as SocialApp;
            patch(listRow.key, { name });
            setListing(undefined);
            onPickName?.(app, name);
          }}
          onClose={() => setListing(undefined)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  label: { color: Colors.text.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  app: {
    width: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg.elevated,
    borderRadius: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.bg.input,
    color: Colors.text.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Colors.bg.input,
    borderRadius: 10,
    padding: 12,
  },
  choiceText: { flexShrink: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
