import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Dashboard, DashboardWidget, DashboardWidgetType } from '../types/dashboard';
import { getDashboards, WIDGET_INFO } from '../utils/dashboard-utils';

export const DASHBOARDS_STORAGE_KEY = 'recupero-dashboards';

export interface DashboardsStore {
  /** Empty until the first change; read it with getDashboards, which fills in the default one. */
  dashboards: Dashboard[];
  /** The dashboard on screen. Stays on this device. */
  activeId?: string;
  setActive: (dashboardId: string) => void;
  /** Adds an empty dashboard, or a copy of `copyOfId`, and shows it. */
  addDashboard: (name: string, copyOfId?: string) => void;
  renameDashboard: (dashboardId: string, name: string) => void;
  /** Deletes a dashboard. The last one stays. */
  removeDashboard: (dashboardId: string) => void;
  /** Puts back dashboards as they were, for Undo. */
  restoreDashboards: (dashboards: Dashboard[], activeId?: string) => void;
  setWidgets: (dashboardId: string, widgets: DashboardWidget[]) => void;
  /** Adds a widget at the end. Returns its id. */
  addWidget: (dashboardId: string, type: DashboardWidgetType) => string;
  updateWidget: (dashboardId: string, widgetId: string, patch: Partial<Omit<DashboardWidget, 'id' | 'type'>>) => void;
  removeWidget: (dashboardId: string, widgetId: string) => void;
}

const clone = (dashboards: readonly Dashboard[]): Dashboard[] =>
  dashboards.map(dashboard => ({ ...dashboard, widgets: [...dashboard.widgets] }));

export const useDashboardsStore = create<DashboardsStore>()(
  persist(
    set => {
      const edit = (dashboardId: string, change: (dashboard: Dashboard) => Dashboard) =>
        set(state => ({
          dashboards: clone(getDashboards(state.dashboards)).map(dashboard =>
            dashboard.id === dashboardId ? change(dashboard) : dashboard,
          ),
        }));
      return {
        dashboards: [],
        activeId: undefined,
        setActive: activeId => set({ activeId }),
        addDashboard: (name, copyOfId) =>
          set(state => {
            const current = clone(getDashboards(state.dashboards));
            const source = current.find(dashboard => dashboard.id === copyOfId);
            const id = uuidv4();
            const widgets = (source?.widgets ?? []).map(widget => ({ ...widget, id: uuidv4() }));
            return { dashboards: [...current, { id, name, widgets }], activeId: id };
          }),
        renameDashboard: (dashboardId, name) => edit(dashboardId, dashboard => ({ ...dashboard, name })),
        removeDashboard: dashboardId =>
          set(state => {
            const left = clone(getDashboards(state.dashboards)).filter(dashboard => dashboard.id !== dashboardId);
            return left.length > 0 ? { dashboards: left, activeId: left[0].id } : state;
          }),
        restoreDashboards: (dashboards, activeId) => set({ dashboards, activeId }),
        setWidgets: (dashboardId, widgets) => edit(dashboardId, dashboard => ({ ...dashboard, widgets })),
        addWidget: (dashboardId, type) => {
          const id = uuidv4();
          edit(dashboardId, dashboard => ({
            ...dashboard,
            widgets: [...dashboard.widgets, { id, type, size: WIDGET_INFO[type].sizes[0] }],
          }));
          return id;
        },
        updateWidget: (dashboardId, widgetId, patch) =>
          edit(dashboardId, dashboard => ({
            ...dashboard,
            widgets: dashboard.widgets.map(widget => (widget.id === widgetId ? { ...widget, ...patch } : widget)),
          })),
        removeWidget: (dashboardId, widgetId) =>
          edit(dashboardId, dashboard => ({
            ...dashboard,
            widgets: dashboard.widgets.filter(widget => widget.id !== widgetId),
          })),
      };
    },
    {
      name: DASHBOARDS_STORAGE_KEY,
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      merge: (persisted, current) => {
        const state = persisted as Partial<DashboardsStore> | undefined;
        return { ...current, ...state, dashboards: state?.dashboards ?? [] };
      },
    },
  ),
);
