import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { AppUsage } from '../../../modules/app-usage';
import { useAppUsagePermission } from '../../hooks/use-app-usage-permission';
import { useChatPics } from '../../hooks/use-chat-pics';
import { Colors } from '../../utils/colors';
import { Text } from '../text';
import { ChatPicsGallery } from './chat-pics-gallery';

/** Android: logging chats as contact by itself, and the profile pics saved from them. Shows nothing elsewhere. */
export function PeopleAutoLog() {
  const { mediaWatch } = useAppUsagePermission();
  const [galleryOpen, setGalleryOpen] = useState(false);
  const { pics } = useChatPics();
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
              : '💬 Turn on Notification access to auto-log WhatsApp and Messenger chats with these people, and to save profile pics from chats.'}
          </Text>
        </Pressable>
      ) : null}
      {AppUsage?.getChatPics && mediaWatch ? (
        <Pressable
          style={({ pressed }) => [styles.auto, pressed && styles.pressed]}
          onPress={() => setGalleryOpen(true)}
          accessibilityRole="button"
        >
          <Text style={styles.autoText}>
            {`📷 Chat pics · ${pics.length} saved from WhatsApp, Messenger and Instagram. Tap to give them to your people.`}
          </Text>
        </Pressable>
      ) : null}
      {galleryOpen ? <ChatPicsGallery onClose={() => setGalleryOpen(false)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  auto: { padding: 10, borderRadius: 10, backgroundColor: Colors.bg.card },
  autoText: { color: Colors.text.light, fontSize: 12, lineHeight: 17 },
});
