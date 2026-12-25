import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { useSidebarButton } from '../hooks/use-sidebar-button';
import { Colors } from '../utils/colors';
import { Button } from './button';
import { SidebarMenuButton } from './sidebar/sidebar-menu-button';

interface Props {
  /** Override default goBack(). When omitted, calls navigation.goBack(). */
  onPress?: () => void;
}

/** On the sidebar's own screens this is the ☰ button instead (see SidebarMenuButton); the phone's Back still works. */
export function BackButton({ onPress }: Props) {
  const navigation = useNavigation();
  const sidebarButton = useSidebarButton();
  if (sidebarButton) return <SidebarMenuButton spot="start" />;

  return (
    <Button
      variant="icon"
      onPress={onPress ?? navigation.goBack}
      accessibilityLabel="Back"
    >
      <Ionicons
        name="chevron-back"
        size={28}
        color={Colors.text.primary}
      />
    </Button>
  );
}
