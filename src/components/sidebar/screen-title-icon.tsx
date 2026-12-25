import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { getSidebarScreen } from '../../data/sidebar-screens';
import { Colors } from '../../utils/colors';

/** The icon before a screen's title: the one its sidebar entry has, filled because the screen is open. */
export function ScreenTitleIcon({ id }: { id: string }) {
  const icon = getSidebarScreen(id)?.icon;
  return icon ? (
    <Ionicons
      name={icon}
      size={22}
      color={Colors.text.primary}
    />
  ) : null;
}
