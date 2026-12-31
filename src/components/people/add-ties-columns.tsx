import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';

interface AddTiesColumnsProps {
  people: React.ReactNode;
  form: React.ReactNode;
  footer: React.ReactNode;
  tree: React.ReactNode;
}

/** Add ties on a landscape web window: people, the form with its Save button, and the tree side by side. */
export function AddTiesColumns({ people, form, footer, tree }: AddTiesColumnsProps) {
  return (
    <View style={styles.columns}>
      <View style={styles.people}>{people}</View>
      <View style={styles.formColumn}>
        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
        >
          {form}
        </ScrollView>
        <View style={styles.footer}>{footer}</View>
      </View>
      <View style={styles.tree}>{tree}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flex: 1, flexDirection: 'row', borderTopWidth: 1, borderTopColor: Colors.border.default },
  people: { width: 300, borderRightWidth: 1, borderRightColor: Colors.border.default },
  formColumn: { width: 540, flexShrink: 1, borderRightWidth: 1, borderRightColor: Colors.border.default },
  form: { gap: 11, padding: 16 },
  footer: { borderTopWidth: 1, borderTopColor: Colors.border.default, padding: 12, gap: 6 },
  tree: { flex: 1, minWidth: 280 },
});
