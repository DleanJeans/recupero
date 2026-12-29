import React from 'react';
import { CheckboxRow } from '../checkbox-row';

interface Props {
  value: boolean;
  onChange: (value: boolean) => void;
}

/** Category form: whether Routines shows the Cook a meal button while this category is selected. */
export function CategoryCookBatchField({ value, onChange }: Props) {
  return (
    <CheckboxRow
      label="Cook a meal button"
      hint="Shows above Add behavior on Routines while this category is selected"
      checked={value}
      onToggle={() => onChange(!value)}
    />
  );
}
