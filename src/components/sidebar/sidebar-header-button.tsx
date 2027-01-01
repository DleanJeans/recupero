import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { Button } from '../button';
import { Text } from '../text';

interface SidebarHeaderButtonProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  /** On the icon-only rail the tooltip opens to the side; beside the title it opens below */
  rail: boolean;
  onPress: () => void;
}

/** An icon button at the top of the web sidebar, with its name shown as soon as the pointer is over it. */
export function SidebarHeaderButton({ icon, label, rail, onPress }: SidebarHeaderButtonProps) {
  const [hovered, setHovered] = useState(false);
  return (
    <View>
      <Button
        variant="icon"
        accessibilityLabel={label}
        style={[styles.button, hovered && styles.hover]}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        onPress={() => {
          setHovered(false);
          onPress();
        }}
      >
        <Ionicons
          name={icon}
          size={18}
          color={hovered ? Colors.text.primary : Colors.text.muted}
        />
      </Button>
      {hovered && (
        <View style={[styles.tooltip, rail ? styles.tooltipSide : styles.tooltipBelow]}>
          <Text
            style={styles.tooltipText}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 28, minHeight: 32, width: 28, height: 32 },
  hover: { backgroundColor: Colors.bg.card },
  tooltip: {
    position: 'absolute',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: Colors.bg.input,
    pointerEvents: 'none',
    // Without this the tooltip is squeezed into the button's width
    ...({ width: 'max-content' } as object),
  },
  tooltipBelow: { top: '100%', right: 0, marginTop: 4 },
  tooltipSide: { left: '100%', top: 5, marginLeft: 8 },
  tooltipText: { color: Colors.text.primary, fontSize: 12, fontWeight: '600' },
});
