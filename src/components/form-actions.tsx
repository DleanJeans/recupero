import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsWide } from '../hooks/use-wide-layout';
import { Button } from './button';

interface FormActionsProps {
  saveLabel: string;
  onSave: () => void;
  /** Omitted for something new. */
  deleteLabel?: string;
  onDelete?: () => void;
}

/**
 * Save and Delete at the end of a form. Wide windows get compact buttons in one row (Delete left, Save right) instead
 * of bars across the page.
 */
export function FormActions({ saveLabel, onSave, deleteLabel, onDelete }: FormActionsProps) {
  const wide = useIsWide();
  return (
    <View style={wide ? styles.wide : styles.stacked}>
      <Button
        variant="primary"
        onPress={onSave}
        style={wide && styles.wideButton}
      >
        {saveLabel}
      </Button>
      {onDelete && deleteLabel ? (
        <Button
          variant="danger"
          onPress={onDelete}
          style={wide && styles.wideButton}
        >
          {deleteLabel}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stacked: { gap: 18 },
  wide: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  wideButton: { minWidth: 180, paddingHorizontal: 32 },
});
