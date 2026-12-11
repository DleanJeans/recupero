import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppIcon } from '../../../components/app-icon';
import { AppModal } from '../../../components/app-modal';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

export interface StepIngredientOption {
  id: string;
  name: string;
  icon?: React.ComponentProps<typeof AppIcon>['value'];
}

interface StepIngredientsModalProps {
  visible: boolean;
  options: StepIngredientOption[];
  selectedIds: string[];
  onConfirm: (ids: string[]) => void;
  onClose: () => void;
}

/** Tick which of the meal's ingredients a recipe step uses. */
export function StepIngredientsModal({ visible, options, selectedIds, onConfirm, onClose }: StepIngredientsModalProps) {
  const [chosen, setChosen] = useState(selectedIds);
  // Start from the step's current ingredients each time the picker opens.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only reset when it opens
  useEffect(() => {
    if (visible) setChosen(selectedIds);
  }, [visible]);
  return (
    <AppModal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close"
      >
        <Pressable style={styles.menu}>
          <Text style={styles.title}>Ingredients in this step</Text>
          <ScrollView>
            {options.length === 0 && <Text style={styles.empty}>Add ingredients to the meal first.</Text>}
            {options.map(option => {
              const selected = chosen.includes(option.id);
              return (
                <Pressable
                  key={option.id}
                  style={styles.option}
                  onPress={() =>
                    setChosen(current =>
                      current.includes(option.id) ? current.filter(id => id !== option.id) : [...current, option.id],
                    )
                  }
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                >
                  <Ionicons
                    name={selected ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={selected ? '#4ade80' : Colors.text.muted}
                  />
                  <AppIcon
                    value={option.icon}
                    size={26}
                    fallback="🍽️"
                  />
                  <Text
                    style={styles.label}
                    numberOfLines={1}
                  >
                    {option.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.footer}>
            <Button
              variant="secondary"
              onPress={onClose}
              accessibilityLabel="Cancel"
            >
              Cancel
            </Button>
            <Button
              onPress={() => onConfirm(chosen)}
              accessibilityLabel="Confirm ingredients"
            >
              Confirm
            </Button>
          </View>
        </Pressable>
      </Pressable>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', paddingHorizontal: 32 },
  menu: {
    maxHeight: '60%',
    backgroundColor: Colors.bg.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingVertical: 6,
  },
  title: { color: Colors.text.primary, fontSize: 15, fontWeight: '700', padding: 14, paddingBottom: 6 },
  empty: { color: Colors.text.faint, fontSize: 13, padding: 14 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, paddingHorizontal: 14, paddingTop: 8 },
  label: { color: Colors.text.primary, fontSize: 15, flexShrink: 1 },
});
