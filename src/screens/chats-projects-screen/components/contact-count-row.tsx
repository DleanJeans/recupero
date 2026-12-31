import React from 'react';
import { CueToggle } from '../../../components/cues/cue-toggle';
import { useLastSent } from '../../../hooks/use-last-sent';
import { useNameTrackingStore } from '../../../store/name-tracking-store';
import { formatDateTimeLabel } from '../../../utils/date-time-input-utils';
import { canNoticeSends, canReadNames } from '../../../utils/name-tracking-sync';
import { SettingsRow } from './settings-row';

/** Whether a chat counts as contact, and on the phone the last message noticed, to see that it works. */
export function ContactCountRow() {
  const countAsContact = useNameTrackingStore(state => state.countAsContact);
  const setCountAsContact = useNameTrackingStore(state => state.setCountAsContact);
  const last = useLastSent();
  const notices = canNoticeSends();

  let hint = 'Fills Social like a message does';
  if (notices && countAsContact) {
    hint = last ? `Last message noticed: ${formatDateTimeLabel(last.timestamp)}` : 'No sent message noticed yet';
  } else if (!notices && canReadNames()) {
    hint = 'Install the newest APK to count quick messages';
  }
  return (
    <SettingsRow
      first
      label={notices || !canReadNames() ? 'After a message or 1 minute' : 'After 1 minute in the chat'}
      hint={hint}
    >
      <CueToggle
        value={countAsContact}
        onValueChange={setCountAsContact}
        accessibilityLabel="Count a chat as contact"
      />
    </SettingsRow>
  );
}
