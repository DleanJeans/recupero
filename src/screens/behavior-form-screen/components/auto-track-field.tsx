import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { AppUsage } from '../../../../modules/app-usage';
import { AppPickerModal, AppRowIcon } from '../../../components/app-picker-modal';
import { Button } from '../../../components/button';
import { CheckboxRow } from '../../../components/checkbox-row';
import { Text } from '../../../components/text';
import { useAppUsagePermission } from '../../../hooks/use-app-usage-permission';
import type { AutoTrackForm, PickedApp, PickedMacApp } from '../../../hooks/use-auto-track-form';
import { useMacUsageStore } from '../../../store/mac-usage-store';
import { normalizeSiteDomain } from '../../../utils/app-usage-utils';
import { Colors } from '../../../utils/colors';
import { AutoTrackSiteInput } from './auto-track-site-input';
import { MacAppPickerList } from './mac-app-picker-list';
import { OtherTrackerCard } from './other-tracker-card';
import { PlatformTile } from './platform-tile';
import { TrackedAppRow } from './tracked-app-row';

interface AutoTrackFieldProps {
  form: AutoTrackForm;
  categoryId: string | undefined;
  onAppPick: (app: PickedApp) => void;
  onMacAppPick: (app: PickedMacApp) => void;
  onSiteToggle: () => void;
}

/**
 * One app and the platforms its time is counted on. The same on every device: an Android phone counts the app and
 * Firefox, a computer's browser extension counts the website, and an iPhone only edits this.
 */
export function AutoTrackField({ form, categoryId, onAppPick, onMacAppPick, onSiteToggle }: AutoTrackFieldProps) {
  const { usageAccess } = useAppUsagePermission();
  const [pickerOpen, setPickerOpen] = useState(false);
  const { app, appOn, macApp, siteOn, domain } = form;
  const macApps = useMacUsageStore(state => state.apps);
  const [macPickerOpen, setMacPickerOpen] = useState(false);
  const site = normalizeSiteDomain(domain);

  return (
    <CheckboxRow
      label="Auto-track"
      hint="Log time in an app and on its website"
      checked={form.enabled}
      onToggle={form.toggleEnabled}
    >
      {form.enabled && (
        <View style={styles.content}>
          <View style={styles.appRow}>
            {app ? <AppRowIcon packageName={app.packageName} /> : null}
            <Text
              style={[styles.appLabel, !app && styles.placeholder]}
              numberOfLines={1}
            >
              {app?.label ?? 'No app selected'}
            </Text>
            <Button
              size="sm"
              onPress={() => setPickerOpen(true)}
            >
              {app ? 'Change' : 'Choose app'}
            </Button>
          </View>
          <View style={styles.tiles}>
            <PlatformTile
              platform="android"
              label="Android"
              detail={app?.label ?? 'Choose app'}
              selected={appOn && app != null}
              onPress={app ? form.toggleApp : () => setPickerOpen(true)}
            />
            <PlatformTile
              platform="mac"
              label="Mac"
              detail={macApp?.label ?? (macApps ? 'Choose app' : 'Not connected')}
              selected={macApp != null}
              onPress={macApps || macApp ? () => setMacPickerOpen(open => !open) : undefined}
            />
            <PlatformTile
              platform="website"
              label="Website"
              detail={siteOn ? site || 'Add site' : site || 'Off'}
              selected={siteOn}
              onPress={onSiteToggle}
            />
            <PlatformTile
              platform="iphone"
              label="iPhone"
              detail="Not possible"
            />
          </View>
          {(macPickerOpen || macApp) && (
            <TrackedAppRow
              place="Mac"
              label={macApp?.label}
              onChange={macApps ? () => setMacPickerOpen(open => !open) : undefined}
              onRemove={() => form.setMacApp(undefined)}
            />
          )}
          {macPickerOpen && macApps && (
            <MacAppPickerList
              apps={macApps}
              onPick={picked => {
                setMacPickerOpen(false);
                onMacAppPick({ bundleId: picked.bundleId, label: picked.label });
              }}
            />
          )}
          {siteOn && (
            <AutoTrackSiteInput
              domain={domain}
              onDomainChange={form.setDomain}
            />
          )}
          {form.others.map(other => (
            <OtherTrackerCard
              key={other.behavior.id}
              other={other}
              target={other.site ? site : (app?.label ?? '')}
              categoryId={categoryId}
              answer={form.answers[other.behavior.id]}
              onAnswer={bringIn => form.answer(other.behavior.id, bringIn)}
            />
          ))}
          {AppUsage && !usageAccess && (appOn || siteOn) && (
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
          {Platform.OS === 'ios' && (
            <Text style={styles.note}>
              Time in iPhone apps can't be counted, because Apple keeps it private. Your Android phone and computer
              count the rest.
            </Text>
          )}
          <Text style={styles.note}>
            {AppUsage
              ? 'Sessions of a minute or more are logged when you open Recupero.'
              : 'Sessions of a minute or more are logged. The app is counted on your Android phone.'}
          </Text>
          <AppPickerModal
            visible={pickerOpen}
            onClose={() => setPickerOpen(false)}
            onPick={picked => {
              setPickerOpen(false);
              onAppPick(picked);
            }}
          />
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 10,
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 54,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Colors.bg.card,
  },
  appLabel: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 15,
  },
  placeholder: {
    color: Colors.text.faint,
  },
  tiles: {
    flexDirection: 'row',
    gap: 6,
  },
  note: {
    color: Colors.text.muted,
    fontSize: 12,
  },
});
