import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppPickerModal, AppRowIcon } from '../../../components/app-picker-modal';
import { Text, TextInput } from '../../../components/text';
import type { BringBackStyle, GuidedApp, GuidedGuard } from '../../../types/guided-routine';
import { Colors } from '../../../utils/colors';
import { SUGGESTED_GUARD_APPS, siteHost } from '../../../utils/guided-routine-utils';
import { OptionChips } from './option-chips';

interface Props {
  guard: GuidedGuard;
  onChange: (guard: GuidedGuard) => void;
}

const MODES: { value: GuidedGuard['mode']; label: string }[] = [
  { value: 'list', label: 'Only these' },
  { value: 'all', label: 'All other apps' },
];

const STYLES: { value: BringBackStyle; label: string }[] = [
  { value: 'straight', label: 'Straight back' },
  { value: 'countdown', label: 'Countdown' },
  { value: 'ask', label: 'Ask me' },
];

export function GuardFields({ guard, onChange }: Props) {
  const [picking, setPicking] = useState(false);
  const [site, setSite] = useState('');
  const set = (patch: Partial<GuidedGuard>) => onChange({ ...guard, ...patch });

  const chosen = new Set(guard.apps.map(app => app.packageName));
  const apps: GuidedApp[] = [...guard.apps, ...SUGGESTED_GUARD_APPS.filter(app => !chosen.has(app.packageName))].sort(
    (a, b) => a.label.localeCompare(b.label),
  );

  const toggle = (app: GuidedApp) =>
    set({
      apps: chosen.has(app.packageName)
        ? guard.apps.filter(a => a.packageName !== app.packageName)
        : [...guard.apps, app],
    });

  const addSite = () => {
    const host = siteHost(site);
    if (!host) return;
    if (!guard.sites.includes(host)) set({ sites: [...guard.sites, host] });
    setSite('');
  };

  return (
    <View style={styles.wrap}>
      <OptionChips
        options={MODES}
        value={guard.mode}
        onChange={mode => set({ mode })}
      />

      {guard.mode === 'list' ? (
        <>
          <View style={styles.chips}>
            {apps.map(app => {
              const active = chosen.has(app.packageName);
              return (
                <Pressable
                  key={app.packageName}
                  style={[styles.chip, active && styles.chipOn]}
                  onPress={() => toggle(app)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: active }}
                >
                  <AppRowIcon packageName={app.packageName} />
                  <Text style={[styles.chipText, active && styles.chipTextOn]}>{app.label}</Text>
                </Pressable>
              );
            })}
            <Pressable
              style={styles.chip}
              onPress={() => setPicking(true)}
              accessibilityRole="button"
            >
              <Ionicons
                name="add"
                size={16}
                color={Colors.text.secondary}
              />
              <Text style={styles.chipText}>App</Text>
            </Pressable>
          </View>

          <View style={styles.chips}>
            {guard.sites.map(host => (
              <Pressable
                key={host}
                style={[styles.chip, styles.chipOn]}
                onPress={() => set({ sites: guard.sites.filter(s => s !== host) })}
                accessibilityLabel={`Remove ${host}`}
              >
                <Text style={[styles.chipText, styles.chipTextOn]}>{host}</Text>
                <Ionicons
                  name="close"
                  size={14}
                  color={Colors.text.primary}
                />
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.input}
            value={site}
            onChangeText={setSite}
            onSubmitEditing={addSite}
            onBlur={addSite}
            placeholder="Add a website, like reddit.com"
            placeholderTextColor={Colors.text.faint}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="done"
          />
          <Text style={styles.hint}>Websites are seen in Firefox only. For Chrome, add the whole app.</Text>
        </>
      ) : (
        <Text style={styles.hint}>
          The app this routine opens, Recupero, your home screen, Phone and Settings stay allowed.
        </Text>
      )}

      <Text style={styles.label}>How</Text>
      <OptionChips
        options={STYLES}
        value={guard.style}
        onChange={style => set({ style })}
      />
      <Text style={styles.label}>What I want to hear then</Text>
      <TextInput
        style={[styles.input, styles.note]}
        value={guard.note}
        onChangeText={note => set({ note })}
        placeholder="A line to yourself"
        placeholderTextColor={Colors.text.faint}
        multiline
      />

      <AppPickerModal
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={app => {
          setPicking(false);
          if (!chosen.has(app.packageName))
            set({ apps: [...guard.apps, { packageName: app.packageName, label: app.label }] });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border.light,
  },
  chipOn: { borderColor: Colors.type.neutral, backgroundColor: Colors.bg.elevated },
  chipText: { color: Colors.text.light, fontSize: 13 },
  chipTextOn: { color: Colors.text.primary, fontWeight: '600' },
  input: {
    color: Colors.text.primary,
    backgroundColor: Colors.bg.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  note: { minHeight: 68, textAlignVertical: 'top' },
  label: { color: Colors.text.light, fontSize: 13 },
  hint: { color: Colors.text.muted, fontSize: 12 },
});
