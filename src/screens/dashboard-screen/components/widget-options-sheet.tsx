import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { CueSegmentedControl } from '../../../components/cues/cue-segmented-control';
import { SheetDialog } from '../../../components/sheet-dialog';
import { Text } from '../../../components/text';
import { useDashboardsStore } from '../../../store/dashboards-store';
import type { Dashboard, DashboardWidget } from '../../../types/dashboard';
import { Colors } from '../../../utils/colors';
import { getWidgetSizes, moveWidgetTo, WIDGET_INFO, WIDGET_SIZE_LABELS } from '../../../utils/dashboard-utils';
import { WidgetNeedOptions } from './widget-need-options';
import { WidgetTargetOptions } from './widget-target-options';

interface WidgetOptionsSheetProps {
  dashboard: Dashboard;
  widget: DashboardWidget;
  onClose: () => void;
}

/** Size, place and content of one widget. */
export function WidgetOptionsSheet({ dashboard, widget, onClose }: WidgetOptionsSheetProps) {
  const updateWidget = useDashboardsStore(state => state.updateWidget);
  const setWidgets = useDashboardsStore(state => state.setWidgets);
  const sizes = getWidgetSizes(widget.type);
  const index = dashboard.widgets.findIndex(({ id }) => id === widget.id);
  const update = (patch: Partial<Omit<DashboardWidget, 'id' | 'type'>>) => updateWidget(dashboard.id, widget.id, patch);
  const shift = (by: number) => {
    const target = dashboard.widgets[index + by];
    if (target) setWidgets(dashboard.id, moveWidgetTo(dashboard.widgets, widget.id, target.id));
  };

  return (
    <SheetDialog
      title={WIDGET_INFO[widget.type].name}
      onClose={onClose}
    >
      {sizes.length > 1 && (
        <CueSegmentedControl
          value={widget.size}
          options={sizes.map(value => ({ value, label: WIDGET_SIZE_LABELS[value] }))}
          onChange={size => update({ size })}
        />
      )}
      <View style={styles.shift}>
        <Button
          style={styles.shiftButton}
          disabled={index <= 0}
          onPress={() => shift(-1)}
        >
          <Ionicons
            name="arrow-back"
            size={18}
            color={Colors.text.primary}
          />
          <Text style={styles.shiftText}>Earlier</Text>
        </Button>
        <Button
          style={styles.shiftButton}
          disabled={index >= dashboard.widgets.length - 1}
          onPress={() => shift(1)}
        >
          <Text style={styles.shiftText}>Later</Text>
          <Ionicons
            name="arrow-forward"
            size={18}
            color={Colors.text.primary}
          />
        </Button>
      </View>
      {widget.type === 'needs' ? (
        <WidgetNeedOptions
          needIds={widget.needIds}
          onChange={needIds => update({ needIds })}
        />
      ) : (
        <WidgetTargetOptions
          type={widget.type}
          target={widget.target}
          onChange={target => update({ target })}
        />
      )}
      <Button
        variant="primary"
        onPress={onClose}
      >
        Done
      </Button>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  shift: { flexDirection: 'row', gap: 8 },
  shiftButton: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 0,
  },
  shiftText: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
});
