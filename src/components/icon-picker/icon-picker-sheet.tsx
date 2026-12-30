import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../../utils/colors';
import { parseIcon } from '../../utils/icon-utils';
import { AppModal } from '../app-modal';
import { Button } from '../button';
import { CueSegmentedControl } from '../cues/cue-segmented-control';
import { Text } from '../text';
import { AppsPanel } from './apps-panel';
import { EmojiGrid } from './emoji-grid';
import { ImagePanel } from './image-panel';
import { KitchenPanel } from './kitchen-panel';
import { StackPanel } from './stack-panel';

type Tab = 'emoji' | 'mix' | 'image' | 'apps';
type MixMode = 'kitchen' | 'stack';

const TABS: { value: Tab; label: string }[] = [
  { value: 'emoji', label: 'Emoji' },
  { value: 'mix', label: 'Mix' },
  { value: 'image', label: 'Image' },
  { value: 'apps', label: 'Apps' },
];

/** iPhone can't list the installed apps. */
const SHOWN_TABS = Platform.OS === 'ios' ? TABS.filter(tab => tab.value !== 'apps') : TABS;

const MIX_MODES: { value: MixMode; label: string }[] = [
  { value: 'kitchen', label: 'Kitchen' },
  { value: 'stack', label: 'Stack' },
];

interface Props {
  value: string;
  /** The item's name, used as the starting image search. */
  nameHint?: string;
  /** See EmojiPicker. */
  forPhoto?: boolean;
  /** No Remove button, where taking the icon away means nothing. */
  hideRemove?: boolean;
  onChange: (value: string) => void;
  onClose: () => void;
}

function initialTabs(value: string): { tab: Tab; mixMode: MixMode } {
  const kind = parseIcon(value).kind;
  if (kind === 'image') return { tab: 'image', mixMode: 'kitchen' };
  if (kind === 'mix') return { tab: 'mix', mixMode: 'kitchen' };
  if (kind === 'stack') return { tab: 'mix', mixMode: 'stack' };
  return { tab: 'emoji', mixMode: 'kitchen' };
}

/** Bottom sheet for any icon: a plain emoji, an Emoji Kitchen mix, stacked emoji, or an image link. */
export function IconPickerSheet({ value, nameHint, forPhoto, hideRemove, onChange, onClose }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [{ tab, mixMode }, setTabs] = useState(() => initialTabs(value));

  const use = (next: string) => {
    onChange(next);
    onClose();
  };

  return (
    <AppModal
      visible
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close icon picker"
        />
        <View style={[styles.sheet, { height, paddingTop: 8 + insets.top, paddingBottom: 16 + insets.bottom }]}>
          <View style={styles.knob} />
          <View style={styles.header}>
            <Button
              variant="icon"
              onPress={onClose}
              accessibilityLabel="Close"
            >
              <Ionicons
                name="close"
                size={24}
                color={Colors.text.primary}
              />
            </Button>
            <View style={styles.flex}>
              <CueSegmentedControl
                value={tab}
                options={SHOWN_TABS}
                onChange={next => setTabs(current => ({ ...current, tab: next }))}
              />
            </View>
            {value !== '' && !hideRemove && (
              <Pressable
                style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                onPress={() => use('')}
                accessibilityLabel="Remove icon"
              >
                <Text style={styles.removeLabel}>Remove</Text>
              </Pressable>
            )}
          </View>
          {tab === 'mix' && (
            <View style={styles.mixModes}>
              {MIX_MODES.map(mode => (
                <Pressable
                  key={mode.value}
                  style={[styles.mixMode, mode.value === mixMode && styles.mixModeOn]}
                  onPress={() => setTabs(current => ({ ...current, mixMode: mode.value }))}
                  accessibilityState={{ selected: mode.value === mixMode }}
                >
                  <Text style={[styles.mixModeLabel, mode.value === mixMode && styles.mixModeLabelOn]}>
                    {mode.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
          <View style={styles.flex}>
            {tab === 'emoji' && (
              <EmojiGrid
                onPick={use}
                nameHint={nameHint}
              />
            )}
            {tab === 'mix' && mixMode === 'kitchen' && (
              <KitchenPanel
                value={value}
                onUse={use}
              />
            )}
            {tab === 'mix' && mixMode === 'stack' && (
              <StackPanel
                value={value}
                onUse={use}
              />
            )}
            {tab === 'apps' && <AppsPanel onUse={use} />}
            {tab === 'image' && (
              <ImagePanel
                value={value}
                nameHint={nameHint}
                autoSearch={!forPhoto}
                onUse={use}
              />
            )}
          </View>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: Colors.bg.card,
    paddingHorizontal: 12,
    gap: 10,
  },
  knob: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.border.dim },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  remove: { paddingHorizontal: 8, paddingVertical: 8 },
  removeLabel: { color: Colors.type.undesirable, fontSize: 13, fontWeight: '600' },
  mixModes: { flexDirection: 'row', gap: 6 },
  mixMode: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  mixModeOn: { borderColor: Colors.cooldown.yellow, backgroundColor: '#2a2410' },
  mixModeLabel: { color: Colors.text.light, fontSize: 12 },
  mixModeLabelOn: { color: Colors.text.primary, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
