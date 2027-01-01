import React from 'react';
import { CheckboxRow } from '../../../components/checkbox-row';
import { useBehaviorStore } from '../../../store/behavior-store';
import type { BehaviorType } from '../../../types/behavior';
import { isTwoMinuteOnByDefault } from '../../../utils/sprint-utils';

interface Props {
  categoryId: string | undefined;
  type: BehaviorType;
  value: boolean | undefined;
  onChange: (value: boolean | undefined) => void;
}

/** Behavior form: the 2-minute timer, on unless switched off here or by the category. */
export function BehaviorTwoMinuteField({ categoryId, type, value, onChange }: Props) {
  const category = useBehaviorStore(s => (categoryId ? s.categories.find(c => c.id === categoryId) : undefined));
  const onByDefault = isTwoMinuteOnByDefault(type, category);
  const checked = value ?? onByDefault;
  return (
    <CheckboxRow
      label="2-minute timer"
      hint={
        value == null && category?.twoMinute === false
          ? `Off for all of ${category.name}`
          : 'A button that counts down 2 minutes, then logs your score'
      }
      checked={checked}
      onToggle={() => onChange(!checked === onByDefault ? undefined : !checked)}
    />
  );
}
