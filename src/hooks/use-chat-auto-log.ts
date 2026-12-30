import { useEffect } from 'react';
import { AppState } from 'react-native';
import { AppUsage } from '../../modules/app-usage';
import { usePeopleStore } from '../store/people-store';
import { planChatContacts } from '../utils/people-utils';
import { collectSeenNames } from '../utils/seen-names-sync';

// The other apps' notifications only feed the saved names list
const AUTO_LOG_PACKAGES = new Set(['com.whatsapp', 'com.whatsapp.w4b', 'com.facebook.orca', 'com.facebook.mlite']);

/** Logs a "message" contact for people who wrote to you in WhatsApp or Messenger (needs Notification access). */
async function syncChatContacts() {
  await collectSeenNames();
  if (!AppUsage?.getChatEvents || !AppUsage.isMediaWatchEnabled?.()) return;
  const store = usePeopleStore.getState();
  const now = Date.now();
  const events = await AppUsage.getChatEvents(store.chatSyncedTs, now);
  // Read again: a contact for time in the same chat may have been logged meanwhile (REC-102)
  const { people, contacts } = usePeopleStore.getState();
  const plan = planChatContacts(
    events.filter(event => AUTO_LOG_PACKAGES.has(event.packageName)),
    people,
    store.chatSyncedTs,
    contacts,
  );
  for (const { personId, ts } of plan) usePeopleStore.getState().logContact(personId, 'message', ts, 'notification');
  store.setChatSyncedTs(now);
}

/** Runs the chat sync at start and whenever the app comes to the front. */
export function useChatAutoLog(ready: boolean) {
  useEffect(() => {
    if (!ready) return;
    syncChatContacts().catch(() => undefined);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') syncChatContacts().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [ready]);
}
