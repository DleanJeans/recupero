import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { CueToggle } from '../../../components/cues/cue-toggle';
import { EmojiPicker } from '../../../components/emoji-picker';
import { RadiusSlider } from '../../../components/radius-slider';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import type { PlaceDraft } from '../types';

interface PlaceEditorProps {
  draft: PlaceDraft;
  /** Whether there is something to save. */
  canSave: boolean;
  bottomInset: number;
  onChange: (changes: Partial<PlaceDraft>) => void;
  onCancel: () => void;
  onSave: () => void;
  onDelete: () => void;
}

/** Name, icon, radius and Home for the place under the pin. */
export function PlaceEditor({ draft, canSave, bottomInset, onChange, onCancel, onSave, onDelete }: PlaceEditorProps) {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: 14 + bottomInset }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.head}>
        <View style={styles.copy}>
          <Text style={styles.title}>{draft.id ? 'Move or edit' : 'Add a place'}</Text>
          <Text
            style={styles.detail}
            numberOfLines={1}
          >
            {draft.address || 'Slide the map under the pin'}
          </Text>
        </View>
        <Button
          variant="icon"
          onPress={onCancel}
          accessibilityLabel="Cancel"
          style={styles.close}
        >
          <Ionicons
            name="close"
            size={22}
            color={Colors.text.secondary}
          />
        </Button>
      </View>

      <View style={styles.nameRow}>
        <EmojiPicker
          value={draft.emoji}
          onChangeText={emoji => onChange({ emoji })}
          nameHint={draft.name}
          style={styles.emojiBox}
        />
        <TextInput
          style={styles.input}
          value={draft.name}
          onChangeText={name => onChange({ name })}
          placeholder="Name, e.g. Office"
          placeholderTextColor={Colors.text.faint}
          accessibilityLabel="Place name"
          maxLength={40}
        />
      </View>

      <RadiusSlider
        value={draft.radiusM}
        onChange={radiusM => onChange({ radiusM })}
        label="Radius"
      />

      <View style={styles.homeRow}>
        <Ionicons
          name="home-outline"
          size={20}
          color={Colors.cue.location}
        />
        <Text style={styles.homeTitle}>Set as Home</Text>
        <CueToggle
          value={draft.isHome}
          accent={Colors.cue.location}
          onValueChange={isHome => onChange({ isHome })}
          accessibilityLabel="Set as Home"
        />
      </View>

      <View style={styles.actions}>
        {draft.id ? (
          <Button
            onPress={onDelete}
            style={styles.action}
          >
            <Text style={styles.delete}>Delete</Text>
          </Button>
        ) : (
          <Button
            onPress={onCancel}
            style={styles.action}
          >
            Cancel
          </Button>
        )}
        <Button
          variant="primary"
          onPress={onSave}
          disabled={!canSave}
          style={[styles.action, styles.save]}
        >
          Save
        </Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: 14, paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  title: { color: Colors.text.primary, fontSize: 19, fontWeight: '700' },
  detail: { color: Colors.text.muted, fontSize: 13 },
  close: { justifyContent: 'center', borderRadius: 22, backgroundColor: Colors.bg.input },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emojiBox: { width: 48, height: 48, borderRadius: 11 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 48,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 0,
    fontSize: 16,
  },
  homeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  homeTitle: { flex: 1, color: Colors.text.primary, fontSize: 15, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, justifyContent: 'center', minHeight: 48, borderRadius: 12 },
  save: { flex: 1.6 },
  delete: { color: '#fca5a5', fontSize: 14, fontWeight: '600' },
});
