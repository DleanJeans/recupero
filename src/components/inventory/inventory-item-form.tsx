import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBehaviorStore } from '../../store/behavior-store';
import { useInventoryStore } from '../../store/inventory-store';
import type { InventoryItem } from '../../types/inventory';
import { Colors } from '../../utils/colors';
import { findEmojiByKeyword } from '../../utils/emoji-data';
import { deleteInventoryItem } from '../../utils/inventory-actions';
import {
  DEFAULT_LOW_COUNT,
  DEFAULT_LOW_DAYS,
  formatAmount,
  getInventoryPlaces,
  parseAmount,
} from '../../utils/inventory-utils';
import { Button } from '../button';
import { CueBehaviorPicker } from '../cues/cue-behavior-picker';
import { EmojiPicker } from '../emoji-picker';
import { FormField } from '../form-field';
import { FullScreenModal } from '../full-screen-modal';
import { SheetDialog } from '../sheet-dialog';
import { Text } from '../text';

interface InventoryItemFormProps {
  /** Undefined = a new item. */
  item?: InventoryItem;
  /** Place filled in for a new item, e.g. the one the list is filtered to. */
  defaultPlace?: string;
  onClose: () => void;
  onAdded?: (itemId: string) => void;
  onDeleted?: () => void;
}

/** Adds an item or edits one: what it is, where it is, its pack size and the behavior that uses it. */
export function InventoryItemForm({ item, defaultPlace = '', onClose, onAdded, onDeleted }: InventoryItemFormProps) {
  const insets = useSafeAreaInsets();
  const items = useInventoryStore(state => state.items);
  const addItem = useInventoryStore(state => state.addItem);
  const updateItem = useInventoryStore(state => state.updateItem);
  const behaviors = useBehaviorStore(state => state.behaviors);
  const [emoji, setEmoji] = useState(item?.emoji ?? '');
  const [name, setName] = useState(item?.name ?? '');
  const [place, setPlace] = useState(item?.place ?? defaultPlace);
  const [left, setLeft] = useState('');
  const [full, setFull] = useState(item ? formatAmount(item.full) : '');
  const [unit, setUnit] = useState(item?.unit ?? '');
  const [behaviorId, setBehaviorId] = useState(item?.behaviorId);
  const [perLog, setPerLog] = useState(item?.behaviorId ? formatAmount(item.perLog) : '');
  const [picking, setPicking] = useState(false);
  const behavior = behaviors.find(candidate => candidate.id === behaviorId);
  const places = getInventoryPlaces(items).filter(candidate => candidate !== place.trim());

  const trimmed = name.trim();
  const fullAmount = parseAmount(full);
  // Left empty, a new item is a full pack
  const leftAmount = left.trim() ? parseAmount(left) : fullAmount;
  const perLogAmount = behaviorId ? parseAmount(perLog || '1') : 0;
  const valid = trimmed && fullAmount && leftAmount != null && (!behaviorId || perLogAmount);

  const save = () => {
    if (!valid || !fullAmount || leftAmount == null) return;
    const switched = Boolean(item?.behaviorId) !== Boolean(behaviorId);
    const input = {
      name: trimmed,
      emoji: emoji || findEmojiByKeyword(trimmed) || '📦',
      place: place.trim(),
      unit: unit.trim(),
      full: fullAmount,
      behaviorId,
      perLog: perLogAmount ?? 0,
      lowAt: item && !switched ? item.lowAt : behaviorId ? DEFAULT_LOW_DAYS : DEFAULT_LOW_COUNT,
      buyTask: item?.buyTask ?? true,
    };
    if (item) updateItem(item.id, input);
    else onAdded?.(addItem(input, leftAmount));
    onClose();
  };

  const remove = () => {
    if (!item) return;
    Alert.alert(`Delete ${item.name}?`, 'Its history and Buy task go too. Your behavior logs stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          onClose();
          onDeleted?.();
          deleteInventoryItem(item.id);
        },
      },
    ]);
  };

  return (
    <SheetDialog
      title={item ? 'Edit item' : 'Add item'}
      onClose={onClose}
    >
      <View style={styles.row}>
        <View>
          <Text style={styles.label}>Icon</Text>
          <EmojiPicker
            value={emoji}
            onChangeText={setEmoji}
            nameHint={name}
            style={styles.emoji}
          />
        </View>
        <FormField
          style={styles.flex}
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder="Hand soap"
          autoFocus={!item}
        />
      </View>
      <FormField
        label="Where it is"
        value={place}
        onChangeText={setPlace}
        placeholder="Bathroom"
      />
      {places.length > 0 && (
        <View style={styles.places}>
          {places.slice(0, 6).map(candidate => (
            <Button
              key={candidate}
              size="sm"
              onPress={() => setPlace(candidate)}
              accessibilityLabel={`Put it in ${candidate}`}
            >
              <Text
                style={styles.placeText}
                numberOfLines={1}
              >
                {candidate}
              </Text>
            </Button>
          ))}
        </View>
      )}
      <View style={styles.row}>
        {!item && (
          <FormField
            style={styles.flex}
            label="Left now"
            value={left}
            onChangeText={setLeft}
            placeholder={full || '250'}
            keyboardType="decimal-pad"
          />
        )}
        <FormField
          style={styles.flex}
          label="Full pack"
          value={full}
          onChangeText={setFull}
          placeholder="250"
          keyboardType="decimal-pad"
        />
        <FormField
          style={styles.flex}
          label="Unit"
          value={unit}
          onChangeText={setUnit}
          placeholder="ml"
          autoCapitalize="none"
        />
      </View>
      <View style={styles.row}>
        <View style={styles.usedBy}>
          <Text style={styles.label}>Used by</Text>
          <Pressable
            style={({ pressed }) => [styles.select, pressed && styles.pressed]}
            onPress={() => setPicking(true)}
            accessibilityRole="button"
            accessibilityLabel={`Used by ${behavior?.name ?? 'nothing'}`}
          >
            <Text
              style={styles.selectText}
              numberOfLines={1}
            >
              {behavior?.name ?? 'Nothing, just kept'}
            </Text>
            <Ionicons
              name="chevron-down"
              size={18}
              color={Colors.text.muted}
            />
          </Pressable>
        </View>
        {behaviorId != null && (
          <FormField
            style={styles.flex}
            label="Each log uses"
            value={perLog}
            onChangeText={setPerLog}
            placeholder="1"
            keyboardType="decimal-pad"
          />
        )}
      </View>
      <Button
        variant="primary"
        disabled={!valid}
        onPress={save}
      >
        {item ? 'Save' : 'Add item'}
      </Button>
      {item && (
        <Button
          variant="ghost"
          onPress={remove}
        >
          <Text style={styles.delete}>Delete item</Text>
        </Button>
      )}
      {picking && (
        <FullScreenModal
          title="Used by"
          onClose={() => setPicking(false)}
        >
          <View style={[styles.picker, { paddingBottom: 16 + insets.bottom }]}>
            <Button
              onPress={() => {
                setBehaviorId(undefined);
                setPicking(false);
              }}
            >
              Nothing, just kept
            </Button>
            <CueBehaviorPicker
              fill
              multiple={false}
              selectedIds={behaviorId ? [behaviorId] : []}
              onChange={ids => {
                setBehaviorId(ids[0]);
                setPicking(false);
              }}
            />
          </View>
        </FullScreenModal>
      )}
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  label: { color: Colors.text.light, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  emoji: { height: 48, borderRadius: 12 },
  places: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -4 },
  placeText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  usedBy: { flex: 1.6, minWidth: 0 },
  select: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: Colors.bg.input,
    paddingLeft: 14,
    paddingRight: 10,
  },
  selectText: { flex: 1, color: Colors.text.primary, fontSize: 16 },
  pressed: { opacity: 0.7 },
  delete: { color: Colors.status.dangerLight, fontSize: 14, fontWeight: '600' },
  picker: { flex: 1, padding: 16, gap: 12 },
});
