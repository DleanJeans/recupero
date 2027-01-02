import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import type {
  PatchNotesDay as PatchNotesDayData,
  PatchNotesItem,
  PatchNotesLinkedItem,
} from '../../../data/patch-notes';
import { useCloudSyncStore } from '../../../store/cloud-sync-store';
import { usePatchNotesStore } from '../../../store/patch-notes-store';
import { useReproStore } from '../../../store/repro-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import {
  formatPatchNotesDate,
  formatPatchNotesTicket,
  isPatchNotesOwner,
  patchNotesItemText,
  patchNotesTicketUrl,
  splitAtPhrase,
} from '../../../utils/patch-notes-utils';

export function PatchNotesDay({ day, newTexts }: { day: PatchNotesDayData; newTexts: string[] }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const checked = usePatchNotesStore(state => state.checked);
  const toggle = usePatchNotesStore(state => state.toggle);
  const reproOwner = useReproStore(state => state.owner);
  const showTickets = useCloudSyncStore(state => isPatchNotesOwner(state.user?.email)) || reproOwner;

  const open = (item: PatchNotesLinkedItem) =>
    item.screen && (navigation.navigate as (screen: string, params?: object) => void)(item.screen, item.params);

  const renderText = (item: PatchNotesItem, text: string, done: boolean) => {
    const textStyle = done ? styles.itemDone : undefined;
    if (typeof item === 'string') return <Text style={textStyle}>{text}</Text>;
    if (!item.screen) return <Text style={textStyle}>{text}</Text>;
    const link = (label: string) => (
      <Text
        style={styles.linkText}
        onPress={() => open(item)}
        accessibilityRole="link"
      >
        {label}
      </Text>
    );
    const parts = splitAtPhrase(text, item.linkPhrase);
    if (parts) {
      return (
        <>
          <Text style={textStyle}>{parts.before}</Text>
          {link(parts.match)}
          <Text style={textStyle}>{parts.after}</Text>
        </>
      );
    }
    return (
      <>
        <Text style={textStyle}>{text} </Text>
        {link(item.linkLabel ?? 'Open')}
      </>
    );
  };

  return (
    <View style={styles.day}>
      <Text style={styles.date}>{formatPatchNotesDate(day.date)}</Text>
      {day.items.map(item => {
        const text = patchNotesItemText(item);
        const done = checked.includes(text);
        const isNew = newTexts.includes(text);
        const webOnly = typeof item !== 'string' && !!item.web;
        const tickets = showTickets && typeof item !== 'string' ? (item.ticket?.split(' ') ?? []) : [];
        return (
          <View
            key={text}
            style={styles.itemRow}
          >
            <Pressable
              onPress={() => toggle(text)}
              style={styles.checkRow}
              accessibilityRole="checkbox"
              accessibilityLabel={text}
              accessibilityState={{ checked: done }}
            >
              <Ionicons
                name={done ? 'checkbox' : 'checkbox-outline'}
                size={22}
                color={done ? Colors.text.primary : Colors.border.light}
              />
              <View style={styles.itemBody}>
                <Text style={styles.item}>
                  {isNew ? (
                    <>
                      <View style={styles.newPill}>
                        <Text
                          style={styles.newPillText}
                          numberOfLines={1}
                        >
                          NEW
                        </Text>
                      </View>{' '}
                    </>
                  ) : null}
                  {webOnly ? (
                    <>
                      <View style={styles.webPill}>
                        <Text
                          style={styles.newPillText}
                          numberOfLines={1}
                        >
                          Web
                        </Text>
                      </View>{' '}
                    </>
                  ) : null}
                  {renderText(item, text, done)}
                  {tickets.map(code => (
                    <Text key={code}>
                      {' '}
                      <Text
                        style={[styles.ticket, done && styles.ticketDone]}
                        onPress={() => Linking.openURL(patchNotesTicketUrl(code))}
                        accessibilityRole="link"
                      >
                        {formatPatchNotesTicket(code)}
                      </Text>
                    </Text>
                  ))}
                </Text>
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { marginBottom: 20 },
  date: { color: Colors.text.white, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 6 },
  checkRow: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  item: { color: Colors.text.white, fontSize: 14, lineHeight: 22 },
  itemDone: { opacity: 0.5, textDecorationLine: 'line-through' },
  ticket: { color: Colors.text.muted, fontSize: 12, textDecorationLine: 'underline' },
  ticketDone: { opacity: 0.5 },
  itemBody: { flex: 1 },
  newPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
    backgroundColor: Colors.status.success,
    transform: [{ translateY: 4 }],
  },
  webPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
    backgroundColor: '#2f7fd8',
    transform: [{ translateY: 4 }],
  },
  newPillText: { color: Colors.text.white, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  linkText: { color: '#5ab0ff', textDecorationLine: 'underline' },
});
