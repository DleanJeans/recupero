import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { AppUsage, type LaunchableApp } from '../../../../modules/app-usage';
import { AppPickerModal } from '../../../components/app-picker-modal';
import { Button } from '../../../components/button';
import { CheckboxRow } from '../../../components/checkbox-row';
import { Text } from '../../../components/text';
import { useAppUsagePermission } from '../../../hooks/use-app-usage-permission';
import { useMacUsageStore } from '../../../store/mac-usage-store';
import { Colors } from '../../../utils/colors';
import { MacAppPickerList } from './mac-app-picker-list';
import { TrackedAppRow } from './tracked-app-row';

interface AutoTrackAppFieldProps {
  enabled: boolean;
  app: LaunchableApp | undefined;
  macApp: { bundleId: string; label: string } | undefined;
  onToggle: () => void;
  onAppChange: (app: LaunchableApp | undefined) => void;
  onMacAppChange: (app: { bundleId: string; label: string } | undefined) => void;
}

/** One switch for time in an app, on the phone and on the Mac. */
export function AutoTrackAppField({
  enabled,
  app,
  macApp,
  onToggle,
  onAppChange,
  onMacAppChange,
}: AutoTrackAppFieldProps) {
  const { usageAccess: granted } = useAppUsagePermission();
  const macApps = useMacUsageStore(state => state.apps);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [macPickerOpen, setMacPickerOpen] = useState(false);

  const web = Platform.OS === 'web';
  if (!AppUsage && !web) return null;
  const hasMac = macApps != null || macApp != null;

  return (
    <CheckboxRow
      label="Auto-track app usage"
      hint="Log time spent in an app automatically"
      checked={enabled}
      onToggle={onToggle}
    >
      {enabled && (
        <View style={styles.content}>
          {AppUsage && !granted && (
            <>
              <Text style={styles.note}>
                Recupero needs usage access to see how long you spend in other apps. Turn it on for Recupero, then come
                back.
              </Text>
              <Button
                size="sm"
                onPress={() => AppUsage?.openPermissionSettings()}
              >
                Grant usage access
              </Button>
            </>
          )}
          {(AppUsage || app) && (
            <TrackedAppRow
              place="Phone"
              label={app?.label}
              onChange={AppUsage ? () => setPickerOpen(true) : undefined}
              onRemove={macApp ? () => onAppChange(undefined) : undefined}
            />
          )}
          {hasMac && (
            <TrackedAppRow
              place="Mac"
              label={macApp?.label}
              onChange={macApps ? () => setMacPickerOpen(open => !open) : undefined}
              onRemove={app ? () => onMacAppChange(undefined) : undefined}
            />
          )}
          {macPickerOpen && macApps && (
            <MacAppPickerList
              apps={macApps}
              onPick={picked => {
                setMacPickerOpen(false);
                onMacAppChange({ bundleId: picked.bundleId, label: picked.label });
              }}
            />
          )}
          {!hasMac && (
            <Text style={styles.note}>
              To track an app on your Mac too, connect the Recupero Mac app to this account.
            </Text>
          )}
          <Text style={styles.note}>
            {hasMac
              ? 'Sessions of a minute or more are logged. Time on the phone and on the Mac both count.'
              : 'Sessions of a minute or more are logged when you open Recupero. Turn on duration XP to earn XP per minute.'}
          </Text>
          {AppUsage && (
            <AppPickerModal
              visible={pickerOpen}
              onClose={() => setPickerOpen(false)}
              onPick={picked => {
                setPickerOpen(false);
                onAppChange(picked);
              }}
            />
          )}
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 10,
  },
  note: {
    color: Colors.text.muted,
    fontSize: 12,
  },
});
