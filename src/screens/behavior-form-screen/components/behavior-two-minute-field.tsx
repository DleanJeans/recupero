import React from 'react';
import { CheckboxRow } from '../../../components/checkbox-row';
import { useBehaviorStore } from '../../../store/behavior-store';

interface Props {
  categoryId: string | undefined;
  value: boolean | undefined;
  onChange: (value: boolean | undefined) => void;
}

/** Behavior form: the 2-minute timer, following the category's switch until changed here. */
export function BehaviorTwoMinuteField({ categoryId, value, onChange }: Props) {
  const category = useBehaviorStore(s => (categoryId ? s.categories.find(c => c.id === categoryId) : undefined));
  const categoryOn = category?.twoMinute != null;
  const checked = value ?? categoryOn;
  return (
    <CheckboxRow
      label="2-minute timer"
      hint={
        value == null && categoryOn
          ? `On for all of ${category?.name}`
          : 'A button that counts down 2 minutes, then logs your score'
      }
      checked={checked}
      onToggle={() => onChange(!checked === categoryOn ? undefined : !checked)}
    />
  );
}
