import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from '@react-navigation/native';
import React from 'react';
import { type ScreenSettingsId, useScreenSettingsStore } from '../../store/screen-settings-store';
import { Colors } from '../../utils/colors';
import { hasFloatingTimerSetting } from '../../utils/launch-app';
import { Button } from '../button';
import { ScreenSettingsSheet } from './screen-settings-sheet';

interface ScreenSettingsButtonProps {
  id: ScreenSettingsId;
  size?: number;
}

/** Gear that opens the screen's own settings. It holds the sheet too, so a row in Settings can open it here. */
export function ScreenSettingsButton({ id, size = 22 }: ScreenSettingsButtonProps) {
  // The same screen can sit in the stack twice: only the one in front shows the sheet
  const focused = useIsFocused();
  const isOpen = useScreenSettingsStore(state => state.openId === id);
  const open = useScreenSettingsStore(state => state.open);
  const close = useScreenSettingsStore(state => state.close);
  // Its one setting is Android only
  if (id === 'timer' && !hasFloatingTimerSetting()) return null;

  return (
    <>
      <Button
        variant="icon"
        onPress={() => open(id)}
        accessibilityLabel={`${id[0].toUpperCase()}${id.slice(1)} settings`}
      >
        <Ionicons
          name="settings-outline"
          size={size}
          color={Colors.text.secondary}
        />
      </Button>
      {isOpen && focused && (
        <ScreenSettingsSheet
          id={id}
          onClose={close}
        />
      )}
    </>
  );
}
