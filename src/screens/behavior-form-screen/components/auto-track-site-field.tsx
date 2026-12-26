import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { AppUsage } from '../../../../modules/app-usage';
import { BrowserExtensionStatus } from '../../../components/browser-extension-status';
import { Button } from '../../../components/button';
import { CheckboxRow } from '../../../components/checkbox-row';
import { SiteWatcherDebug } from '../../../components/site-watcher-debug';
import { Text, TextInput } from '../../../components/text';
import { useAppUsagePermission } from '../../../hooks/use-app-usage-permission';
import { useBrowserExtensionStore } from '../../../store/browser-extension-store';
import { normalizeSiteDomain } from '../../../utils/app-usage-utils';
import { filterExtensionSites, isExtensionOutdated } from '../../../utils/browser-extension-utils';
import { Colors } from '../../../utils/colors';
import { SitePickerList } from './site-picker-list';

interface AutoTrackSiteFieldProps {
  enabled: boolean;
  domain: string;
  onToggle: () => void;
  onDomainChange: (domain: string) => void;
}

export function AutoTrackSiteField({ enabled, domain, onToggle, onDomainChange }: AutoTrackSiteFieldProps) {
  const { usageAccess, siteTracking } = useAppUsagePermission();
  const version = useBrowserExtensionStore(state => state.version);
  const savedSites = useBrowserExtensionStore(state => state.sites);
  const sites = savedSites ?? [];
  const [pickerOpen, setPickerOpen] = useState(false);
  // The box filters the list only while it is being typed in: the arrow shows every site
  const [filtering, setFiltering] = useState(false);

  const web = Platform.OS === 'web';
  if (!AppUsage && !web) return null;

  const normalized = normalizeSiteDomain(domain);
  const options = web ? filterExtensionSites(sites, filtering ? domain : '', window.location?.hostname) : [];
  const invalid = domain.trim() !== '' && !normalized;

  return (
    <CheckboxRow
      label="Auto-track website"
      hint={web ? 'Log time spent on a site automatically' : 'Log time spent on a site in Firefox automatically'}
      checked={enabled}
      onToggle={onToggle}
    >
      {enabled && (
        <View style={styles.content}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="e.g. youtube.com"
              placeholderTextColor={Colors.text.faint}
              value={domain}
              onChangeText={text => {
                onDomainChange(text);
                setFiltering(true);
                setPickerOpen(true);
              }}
              onFocus={() => setPickerOpen(true)}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            {web && sites.length > 0 && (
              <Button
                variant="icon"
                onPress={() => {
                  setFiltering(false);
                  setPickerOpen(open => !open);
                }}
                accessibilityLabel="Sites seen by the extension"
              >
                <Ionicons
                  name={pickerOpen ? 'chevron-up' : 'chevron-down'}
                  size={22}
                  color={Colors.text.muted}
                />
              </Button>
            )}
          </View>
          {pickerOpen && options.length > 0 && (
            <SitePickerList
              sites={options}
              onPick={picked => {
                onDomainChange(picked);
                setFiltering(false);
                setPickerOpen(false);
              }}
            />
          )}
          {invalid && <Text style={styles.error}>Enter a site like youtube.com</Text>}
          {normalized !== '' && normalized !== domain.trim() && (
            <Text style={styles.note}>Tracks {normalized} and its subdomains</Text>
          )}
          {web && <BrowserExtensionStatus />}
          {web && isExtensionOutdated(version) && (
            <Text style={styles.note}>Update the extension in Settings to pick from the sites it saw.</Text>
          )}
          {AppUsage && !usageAccess && (
            <>
              <Text style={styles.note}>Recupero needs usage access to know when Firefox is open.</Text>
              <Button
                size="sm"
                onPress={() => AppUsage?.openPermissionSettings()}
              >
                Grant usage access
              </Button>
            </>
          )}
          {AppUsage && !siteTracking && (
            <>
              <Text style={styles.note}>
                Turn on "Recupero app & website watcher" in Accessibility. It reads only the site name in Firefox's
                address bar. If Android says the setting is restricted, open Recupero's App info, tap ⋮, then "Allow
                restricted settings".
              </Text>
              <Button
                size="sm"
                onPress={() => AppUsage?.openAccessibilitySettings()}
              >
                Open accessibility settings
              </Button>
            </>
          )}
          {AppUsage && <SiteWatcherDebug />}
          <Text style={styles.note}>
            {web
              ? 'Visits of a minute or more are logged. Time on the phone and on the computer both count.'
              : 'Visits of a minute or more are logged when you open Recupero.'}
          </Text>
        </View>
      )}
    </CheckboxRow>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  input: {
    flex: 1,
    backgroundColor: Colors.bg.elevated,
    color: Colors.text.primary,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  error: {
    color: Colors.type.undesirable,
    fontSize: 12,
  },
  note: {
    color: Colors.text.muted,
    fontSize: 12,
  },
});
