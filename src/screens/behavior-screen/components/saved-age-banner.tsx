import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { formatSavedAge } from '../../../utils/saved-fab-utils';
import { formatTime } from '../../../utils/time-utils';

interface Props {
  savedAt: number;
  /** True while Date and Time are set to the saved moment. */
  used: boolean;
  /** Tap on "Use time". Omit to show the banner without the button (time range logs). */
  onToggleUse?: () => void;
}

const GOLD = Colors.cooldown.yellow;
const MS_DAY = 24 * 3600000;

/** Shown above the time picker on a saved-for-later log: how long ago it was saved, and a way to log at that moment. */
export function SavedAgeBanner({ savedAt, used, onToggleUse }: Props) {
  const age = formatSavedAge(savedAt);
  const ageText = age === 'now' ? 'just now' : `${age} ago`;
  const dateText = new Date(savedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const exact = Date.now() - savedAt >= MS_DAY ? `${dateText} · ${formatTime(savedAt)}` : formatTime(savedAt);

  return (
    <View style={styles.banner}>
      <Ionicons
        name="bookmark"
        size={16}
        color={GOLD}
      />
      <Text
        style={styles.text}
        numberOfLines={1}
      >
        Saved <Text style={styles.strong}>{ageText}</Text>
      </Text>
      <Text
        style={styles.exact}
        numberOfLines={1}
      >
        {exact}
      </Text>
      {onToggleUse && (
        <Pressable
          onPress={onToggleUse}
          style={styles.use}
          accessibilityRole="button"
          accessibilityLabel={used ? 'Go back to the previous time' : 'Use the time it was saved'}
        >
          {used && (
            <Ionicons
              name="checkmark"
              size={14}
              color={Colors.text.white}
            />
          )}
          <Text
            style={styles.useText}
            numberOfLines={1}
          >
            {used ? 'Used' : 'Use time'}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    marginBottom: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#5a4a14',
    backgroundColor: '#2b2412',
  },
  text: { color: GOLD, fontSize: 13.5, flexShrink: 0 },
  strong: { color: '#fde68a', fontWeight: '700' },
  exact: { flex: 1, color: '#b59a3a', fontSize: 12.5, textAlign: 'right' },
  use: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: '#3b3216',
  },
  useText: { color: '#fde68a', fontSize: 12.5, fontWeight: '700' },
});
