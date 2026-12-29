import type { SettingsTab } from '../types/navigation';

interface SettingsTabInfo {
  id: SettingsTab;
  label: string;
  /** Ionicons name. */
  icon: 'settings-outline' | 'trophy-outline' | 'pulse-outline' | 'phone-portrait-outline';
}

/** The tabs of Settings. What only one screen uses goes in that screen's own settings (screen-settings) instead. */
export const SETTINGS_TABS: readonly SettingsTabInfo[] = [
  { id: 'general', label: 'General', icon: 'settings-outline' },
  { id: 'xp', label: 'XP', icon: 'trophy-outline' },
  { id: 'tracking', label: 'Tracking', icon: 'pulse-outline' },
  { id: 'app', label: 'App', icon: 'phone-portrait-outline' },
];
