import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { useChecklistsStore } from '../../../store/checklists-store';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { WidgetHint } from '../widget-hint';
import { WidgetTitle } from '../widget-title';
import { ChecklistProgressBody } from './checklist-progress-body';

/** Today's progress through one checklist. */
export function ChecklistWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const checklists = useChecklistsStore(state => state.checklists);
  const checklist = widget.target ? checklists.find(item => item.id === widget.target) : checklists[0];
  if (!checklist) {
    return (
      <>
        <WidgetTitle
          icon="📋"
          title="Checklist"
        />
        <WidgetHint>{widget.target ? 'This checklist was deleted.' : 'Make a checklist on Routines first.'}</WidgetHint>
      </>
    );
  }
  return (
    <ChecklistProgressBody
      checklist={checklist}
      size={widget.size}
      onPress={() => navigation.navigate('ChecklistRun', { checklistId: checklist.id })}
    />
  );
}
