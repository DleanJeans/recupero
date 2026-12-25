import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { FormField } from '../../../components/form-field';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text } from '../../../components/text';
import { useDashboardsStore } from '../../../store/dashboards-store';
import { Colors } from '../../../utils/colors';
import { DASHBOARD_NAME_MAX, getDashboards } from '../../../utils/dashboard-utils';
import { OptionRow } from './option-row';

interface NewDashboardSheetProps {
  onClose: () => void;
  onCreated: () => void;
}

/** Names a new dashboard, empty or as a copy of another one. */
export function NewDashboardSheet({ onClose, onCreated }: NewDashboardSheetProps) {
  const dashboards = getDashboards(useDashboardsStore(state => state.dashboards));
  const addDashboard = useDashboardsStore(state => state.addDashboard);
  const [name, setName] = useState('');
  const [copyOfId, setCopyOfId] = useState<string>();
  const trimmed = name.trim();
  const create = () => {
    if (!trimmed) return;
    addDashboard(trimmed, copyOfId);
    onClose();
    onCreated();
  };
  return (
    <SheetDialog
      title="New dashboard"
      onClose={onClose}
    >
      <FormField
        label="Name"
        value={name}
        onChangeText={setName}
        placeholder="Evening"
        maxLength={DASHBOARD_NAME_MAX}
        autoFocus
        onSubmitEditing={create}
      />
      <Text style={styles.label}>Start with</Text>
      <View style={styles.box}>
        <OptionRow
          icon="✨"
          label="Nothing"
          selected={copyOfId == null}
          onPress={() => setCopyOfId(undefined)}
        />
        {dashboards.map(dashboard => (
          <OptionRow
            key={dashboard.id}
            icon="📄"
            label={`A copy of ${dashboard.name}`}
            selected={copyOfId === dashboard.id}
            onPress={() => setCopyOfId(dashboard.id)}
          />
        ))}
      </View>
      <Button
        variant="primary"
        disabled={!trimmed}
        onPress={create}
      >
        Create
      </Button>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  label: { color: Colors.text.light, fontSize: 13, fontWeight: '600', marginBottom: -6 },
  box: { backgroundColor: Colors.bg.input, borderRadius: 14, paddingHorizontal: 14 },
});
