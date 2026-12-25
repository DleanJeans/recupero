import React, { useState } from 'react';
import { useInventoryStore } from '../../store/inventory-store';
import { useUndoToastStore } from '../../store/undo-toast-store';
import type { InventoryStock } from '../../types/inventory';
import { formatAmount, parseAmount } from '../../utils/inventory-utils';
import { Button } from '../button';
import { FormField } from '../form-field';
import { SheetDialog } from '../sheet-dialog';

interface CountSheetProps {
  stock: InventoryStock;
  onClose: () => void;
}

/** Sets how much is really left. */
export function CountSheet({ stock, onClose }: CountSheetProps) {
  const { item, left } = stock;
  const setLeft = useInventoryStore(state => state.setLeft);
  const removeChange = useInventoryStore(state => state.removeChange);
  const showUndo = useUndoToastStore(state => state.show);
  const [text, setText] = useState(formatAmount(left));
  const amount = parseAmount(text);

  const save = () => {
    if (amount == null) return;
    if (amount !== left && text !== formatAmount(left)) {
      const changeId = setLeft(item.id, amount);
      showUndo({
        title: 'Amount corrected',
        body: `${item.name}: ${formatAmount(amount)} ${item.unit} left`,
        onUndo: () => removeChange(changeId),
      });
    }
    onClose();
  };

  return (
    <SheetDialog
      title="How much is left?"
      hint="Logs drift a little. Set what you actually see."
      onClose={onClose}
    >
      <FormField
        label={`${item.name}, in ${item.unit}`}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
        autoFocus
        selectTextOnFocus
        onSubmitEditing={save}
      />
      <Button
        variant="primary"
        disabled={amount == null}
        onPress={save}
      >
        Save
      </Button>
    </SheetDialog>
  );
}
