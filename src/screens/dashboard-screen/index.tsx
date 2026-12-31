import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { WidgetGallery } from '../../components/dashboard/widget-gallery';
import { PillTabs } from '../../components/pill-tabs';
import { SafeAreaView } from '../../components/safe-area-view';
import { SheetDialog } from '../../components/sheet-dialog';
import { TabHeader } from '../../components/tab-header';
import { Text } from '../../components/text';
import { UndoToast } from '../../components/undo-toast';
import { useBackGuard } from '../../hooks/use-back-guard';
import { useMeasuredWidth } from '../../hooks/use-wide-layout';
import { useDashboardsStore } from '../../store/dashboards-store';
import { useUndoToastStore } from '../../store/undo-toast-store';
import type { DashboardWidgetType } from '../../types/dashboard';
import { Colors } from '../../utils/colors';
import { getDashboards, insertWidget, WIDGET_INFO } from '../../utils/dashboard-utils';
import { DashboardEditHeader } from './components/dashboard-edit-header';
import { DashboardGrid } from './components/dashboard-grid';
import { NewDashboardSheet } from './components/new-dashboard-sheet';
import { WidgetOptionsSheet } from './components/widget-options-sheet';

/** Content width from which the widgets to add sit beside the grid while editing. */
const GALLERY_PANEL_MIN = 900;
const GALLERY_PANEL_WIDTH = 300;
const KEPT = 'Your logs are kept';

type Sheet = { kind: 'gallery' } | { kind: 'new' } | { kind: 'options'; widgetId: string };

/** Widgets the user picks and arranges, on as many dashboards as they like. */
export function DashboardScreen() {
  useBackGuard();
  const insets = useSafeAreaInsets();
  const saved = useDashboardsStore(state => state.dashboards);
  const activeId = useDashboardsStore(state => state.activeId);
  const setActive = useDashboardsStore(state => state.setActive);
  const addWidget = useDashboardsStore(state => state.addWidget);
  const removeWidget = useDashboardsStore(state => state.removeWidget);
  const setWidgets = useDashboardsStore(state => state.setWidgets);
  const removeDashboard = useDashboardsStore(state => state.removeDashboard);
  const restoreDashboards = useDashboardsStore(state => state.restoreDashboards);
  const showUndo = useUndoToastStore(state => state.show);
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<Sheet>();
  const [width, onLayout] = useMeasuredWidth();

  const dashboards = getDashboards(saved);
  const dashboard = dashboards.find(({ id }) => id === activeId) ?? dashboards[0];
  const { widgets } = dashboard;
  const panel = editing && width >= GALLERY_PANEL_MIN;
  const optionsWidget = sheet?.kind === 'options' ? widgets.find(({ id }) => id === sheet.widgetId) : undefined;
  const close = () => setSheet(undefined);

  const add = (type: DashboardWidgetType) => {
    const widgetId = addWidget(dashboard.id, type);
    close();
    showUndo({
      title: `${WIDGET_INFO[type].name} added`,
      body: `At the end of ${dashboard.name}`,
      onUndo: () => removeWidget(dashboard.id, widgetId),
    });
  };

  const remove = (widgetId: string) => {
    const index = widgets.findIndex(({ id }) => id === widgetId);
    const widget = widgets[index];
    if (!widget) return;
    removeWidget(dashboard.id, widgetId);
    showUndo({
      title: `${WIDGET_INFO[widget.type]?.name ?? 'Widget'} removed`,
      body: KEPT,
      onUndo: () => {
        const now = useDashboardsStore.getState().dashboards.find(({ id }) => id === dashboard.id);
        if (now) setWidgets(now.id, insertWidget(now.widgets, widget, index));
      },
    });
  };

  const removeCurrent = () => {
    const before = [...dashboards];
    removeDashboard(dashboard.id);
    setEditing(false);
    showUndo({
      title: `${dashboard.name} deleted`,
      body: KEPT,
      onUndo: () => restoreDashboards(before, dashboard.id),
    });
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      {editing ? (
        <DashboardEditHeader
          key={dashboard.id}
          dashboard={dashboard}
          onDelete={dashboards.length > 1 ? removeCurrent : undefined}
          onDone={() => setEditing(false)}
        />
      ) : (
        <>
          <TabHeader
            title="Dashboard"
            actions={
              <Button
                variant="icon"
                onPress={() => setEditing(true)}
                accessibilityLabel="Edit dashboard"
              >
                <Ionicons
                  name="create-outline"
                  size={22}
                  color={Colors.text.secondary}
                />
              </Button>
            }
          />
          <PillTabs
            options={dashboards.map(({ id, name }) => ({ value: id, label: name }))}
            value={dashboard.id}
            onChange={setActive}
            trailing={
              <Button
                variant="icon"
                style={styles.newButton}
                onPress={() => setSheet({ kind: 'new' })}
                accessibilityLabel="New dashboard"
              >
                <Ionicons
                  name="add"
                  size={22}
                  color={Colors.text.light}
                />
              </Button>
            }
          />
        </>
      )}
      <View
        style={styles.body}
        onLayout={onLayout}
      >
        {widgets.length === 0 && !editing ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{`Nothing on ${dashboard.name} yet.`}</Text>
            <Button
              variant="primary"
              onPress={() => {
                setEditing(true);
                if (width < GALLERY_PANEL_MIN) setSheet({ kind: 'gallery' });
              }}
            >
              Add widgets
            </Button>
          </View>
        ) : (
          <DashboardGrid
            key={dashboard.id}
            widgets={widgets}
            editing={editing}
            onReorder={next => setWidgets(dashboard.id, next)}
            onOptions={widgetId => setSheet({ kind: 'options', widgetId })}
            onRemove={remove}
            footer={
              editing &&
              !panel && (
                <Pressable
                  style={({ pressed }) => [styles.addTile, pressed && styles.pressed]}
                  onPress={() => setSheet({ kind: 'gallery' })}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="add"
                    size={22}
                    color={Colors.text.secondary}
                  />
                  <Text style={styles.addText}>Add widget</Text>
                </Pressable>
              )
            }
          />
        )}
        {panel && (
          <ScrollView
            style={styles.panel}
            contentContainerStyle={[styles.panelContent, { paddingBottom: 24 + insets.bottom }]}
          >
            <Text style={styles.panelTitle}>Add a widget</Text>
            <WidgetGallery
              singleColumn
              onAdd={add}
            />
          </ScrollView>
        )}
      </View>
      <UndoToast />
      {sheet?.kind === 'gallery' && (
        <SheetDialog
          title="Add a widget"
          hint={`Tap one to put it on ${dashboard.name}.`}
          onClose={close}
        >
          <WidgetGallery onAdd={add} />
        </SheetDialog>
      )}
      {sheet?.kind === 'new' && (
        <NewDashboardSheet
          onClose={close}
          onCreated={() => setEditing(true)}
        />
      )}
      {optionsWidget && (
        <WidgetOptionsSheet
          dashboard={dashboard}
          widget={optionsWidget}
          onClose={close}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  newButton: { width: 44, borderRadius: 22, backgroundColor: Colors.bg.card },
  body: { flex: 1, flexDirection: 'row' },
  empty: { flex: 1, alignItems: 'center', gap: 14, paddingTop: 48, paddingHorizontal: 32 },
  emptyText: { color: Colors.text.muted, fontSize: 15 },
  addTile: {
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.border.light,
    borderRadius: 16,
  },
  pressed: { opacity: 0.6 },
  addText: { color: Colors.text.secondary, fontSize: 14, fontWeight: '700' },
  panel: {
    flexGrow: 0,
    flexShrink: 0,
    width: GALLERY_PANEL_WIDTH,
    borderLeftWidth: 1,
    borderLeftColor: Colors.bg.input,
    backgroundColor: Colors.bg.darker,
  },
  panelContent: { paddingHorizontal: 16, paddingTop: 8 },
  panelTitle: { color: Colors.text.primary, fontSize: 18, fontWeight: '700', marginBottom: 12 },
});
