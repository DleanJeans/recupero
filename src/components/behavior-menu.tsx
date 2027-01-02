import { useIsFocused } from '@react-navigation/native';
import React, { useCallback, useState } from 'react';
import { useBehaviorMenuStore } from '../store/behavior-menu-store';
import { useBehaviorStore } from '../store/behavior-store';
import { BehaviorMenuDropdown } from './behavior-menu-dropdown';
import { MergeLogsPicker } from './merge-logs-picker';

interface Props {
  /** Show "Select", which starts picking behaviours for a new checklist. Only Routines supports select mode. */
  showSelect?: boolean;
}

/** Draws the open behaviour menu. One per screen that has behaviour cards; only the screen in front shows it. */
export function BehaviorMenu({ showSelect = false }: Props) {
  const focused = useIsFocused();
  const behaviorId = useBehaviorMenuStore(state => state.menu?.behaviorId);
  const close = useBehaviorMenuStore(state => state.close);
  const behavior = useBehaviorStore(
    useCallback(state => (behaviorId ? state.behaviors.find(b => b.id === behaviorId) : undefined), [behaviorId]),
  );
  const [merging, setMerging] = useState(false);

  if (!focused || !behavior) return null;
  if (merging) {
    return (
      <MergeLogsPicker
        behavior={behavior}
        onClose={() => {
          setMerging(false);
          close();
        }}
      />
    );
  }
  return (
    <BehaviorMenuDropdown
      key={behavior.id}
      behavior={behavior}
      showSelect={showSelect}
      onMerge={() => setMerging(true)}
    />
  );
}
