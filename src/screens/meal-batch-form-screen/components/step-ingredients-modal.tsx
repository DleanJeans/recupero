import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

export interface StepIngredientOption {
  id: string;
  name: string;
}

interface StepIngredientsModalProps {
  visible: boolean;
  options: StepIngredientOption[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  onClose: () => void;
}

/** Tick which of the meal's ingredients a recipe step uses. */
export function StepIngredientsModal({ visible, options, selectedIds, onToggle, onClose }: StepIngredientsModalProps) {
  return (
    <Modal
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
              const selected = selectedIds.includes(option.id);
              return (
                <Pressable
                  key={option.id}
                  style={styles.option}
                  onPress={() => onToggle(option.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                >
                  <Ionicons
                    name={selected ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={selected ? '#4ade80' : Colors.text.muted}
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
        </Pressable>
      </Pressable>
    </Modal>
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
  label: { color: Colors.text.primary, fontSize: 15, flexShrink: 1 },
});
