import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { AppUsage } from '../../../modules/app-usage';
import { useAppUsagePermission } from '../../hooks/use-app-usage-permission';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

/** Android: logging chats as contact by itself. Shows nothing elsewhere. */
export function PeopleAutoLog() {
  const { mediaWatch } = useAppUsagePermission();
  const canAutoLog = AppUsage?.getChatEvents != null;

  return (
    <>
      {canAutoLog ? (
        <Pressable
          style={({ pressed }) => [styles.auto, pressed && styles.pressed]}
          onPress={() => (mediaWatch ? undefined : AppUsage?.openNotificationListenerSettings?.())}
          accessibilityRole="button"
        >
          <Text style={styles.autoText}>
            {mediaWatch
              ? '💬 Auto-log on: when someone on this list messages you on WhatsApp or Messenger (matched by name, nickname or phone), it counts as contact.'
              : '💬 Turn on Notification access to auto-log WhatsApp and Messenger chats with these people'}
          </Text>
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  auto: { padding: 10, borderRadius: 10, backgroundColor: Colors.bg.card },
  autoText: { color: Colors.text.light, fontSize: 12, lineHeight: 17 },
});
