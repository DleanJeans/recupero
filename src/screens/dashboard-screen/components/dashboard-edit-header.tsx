import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { useDashboardsStore } from '../../../store/dashboards-store';
import type { Dashboard } from '../../../types/dashboard';
import { Colors } from '../../../utils/colors';
import { DASHBOARD_NAME_MAX } from '../../../utils/dashboard-utils';

interface DashboardEditHeaderProps {
  dashboard: Dashboard;
  /** Undefined for the only dashboard, which stays. */
  onDelete?: () => void;
  onDone: () => void;
}

/** Takes the header's place while editing: the dashboard's name, delete and Done. */
export function DashboardEditHeader({ dashboard, onDelete, onDone }: DashboardEditHeaderProps) {
  const renameDashboard = useDashboardsStore(state => state.renameDashboard);
  const [name, setName] = useState(dashboard.name);
  return (
    <View style={styles.header}>
      <TextInput
        style={styles.name}
        value={name}
        onChangeText={text => {
          setName(text);
          // An emptied field keeps the last name
          if (text.trim()) renameDashboard(dashboard.id, text.trim());
        }}
        maxLength={DASHBOARD_NAME_MAX}
        returnKeyType="done"
        accessibilityLabel="Dashboard name"
      />
      <Button
        variant="icon"
        disabled={!onDelete}
        onPress={onDelete}
        accessibilityLabel="Delete dashboard"
      >
        <Ionicons
          name="trash-outline"
          size={22}
          color={Colors.text.secondary}
        />
      </Button>
      <Button
        variant="primary"
        style={styles.done}
        onPress={onDone}
      >
        <Text style={styles.doneText}>Done</Text>
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  name: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.bg.card,
    color: Colors.text.primary,
    paddingHorizontal: 12,
    paddingVertical: 0,
    fontSize: 20,
    fontWeight: '700',
  },
  done: { height: 44, justifyContent: 'center', borderRadius: 12, paddingVertical: 0 },
  doneText: { color: Colors.bg.black, fontSize: 14, fontWeight: '700' },
});
