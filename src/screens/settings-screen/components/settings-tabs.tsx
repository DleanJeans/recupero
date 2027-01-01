import React from 'react';
import { IconTabs } from '../../../components/icon-tabs';
import { SETTINGS_TABS } from '../../../data/settings-tabs';
import { useNewApk } from '../../../hooks/use-new-apk';
import type { SettingsTab } from '../../../types/navigation';

interface SettingsTabsProps {
  active: SettingsTab;
  onChange: (tab: SettingsTab) => void;
}

/** The Settings tabs. */
export function SettingsTabs({ active, onChange }: SettingsTabsProps) {
  const newApk = useNewApk();
  return (
    <IconTabs
      tabs={SETTINGS_TABS}
      active={active}
      onChange={onChange}
      // The APK download is at the bottom of the App tab
      dot={newApk ? { id: 'app', label: 'new app build' } : undefined}
    />
  );
}
