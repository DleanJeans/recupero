import React from 'react';
import type { DashboardWidget } from '../../types/dashboard';
import { BehaviorWidget } from './widgets/behavior-widget';
import { ChecklistWidget } from './widgets/checklist-widget';
import { GoalWidget } from './widgets/goal-widget';
import { HealthWidget } from './widgets/health-widget';
import { JournalWidget } from './widgets/journal-widget';
import { MoneyWidget } from './widgets/money-widget';
import { NeedsWidget } from './widgets/needs-widget';
import { SunlightWidget } from './widgets/sunlight-widget';
import { SuppliesWidget } from './widgets/supplies-widget';
import { TasksWidget } from './widgets/tasks-widget';
import { UrgeWidget } from './widgets/urge-widget';
import { WeightWidget } from './widgets/weight-widget';

/** What a widget shows, without its card. */
export const WidgetContent = React.memo(function WidgetContent({ widget }: { widget: DashboardWidget }) {
  switch (widget.type) {
    case 'needs':
      return <NeedsWidget widget={widget} />;
    case 'tasks':
      return <TasksWidget widget={widget} />;
    case 'behavior':
      return <BehaviorWidget widget={widget} />;
    case 'goal':
      return <GoalWidget widget={widget} />;
    case 'supplies':
      return <SuppliesWidget widget={widget} />;
    case 'sunlight':
      return <SunlightWidget />;
    case 'weight':
      return <WeightWidget widget={widget} />;
    case 'health':
      return <HealthWidget widget={widget} />;
    case 'journal':
      return <JournalWidget widget={widget} />;
    case 'checklist':
      return <ChecklistWidget widget={widget} />;
    case 'urge':
      return <UrgeWidget widget={widget} />;
    case 'money':
      return <MoneyWidget />;
    // A widget from a newer version of the app, synced here
    default:
      return null;
  }
});
