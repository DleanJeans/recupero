import { Ionicons } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { AppIcon } from '../../../components/app-icon';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface BatchIngredientRowProps {
  name: string;
  icon?: React.ComponentProps<typeof AppIcon>['value'];
  /** Short line under the name, e.g. what this ingredient adds or why it adds nothing. */
  subtitle: string;
  warn?: boolean;
  amountText: string;
  unit: string;
  onChangeAmount: (text: string) => void;
  /** Reorder mode: shows move and remove buttons. */
  editing: boolean;
  isFirst: boolean;
  isLast: boolean;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  /** Shows a button that removes it right away, besides the swipe. */
  showRemove?: boolean;
  /** Press and hold on the icon or name: opens the ingredient's Behavior Details. */
  onOpenDetails?: () => void;
  /** Opens the list of the ingredient's logs to take it from. Undefined hides the button. */
  onPickLog?: () => void;
  /** An existing log is linked to this ingredient. */
  logLinked?: boolean;
}

/** One ingredient on a single row inside the Ingredients card. */
export function BatchIngredientRow({
  name,
  icon,
  subtitle,
  warn = false,
  amountText,
  unit,
  onChangeAmount,
  editing,
  isFirst,
  isLast,
  onMove,
  onRemove,
  showRemove = false,
  onOpenDetails,
  onPickLog,
  logLinked = false,
}: BatchIngredientRowProps) {
  const swipeRef = useRef<SwipeableMethods>(null);
  const confirmRemove = () =>
    Alert.alert(`Remove ${name}?`, 'It is taken out of this meal.', [
      { text: 'Cancel', style: 'cancel', onPress: () => swipeRef.current?.close() },
      { text: 'Remove', style: 'destructive', onPress: onRemove },
    ]);
  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={2}
      overshootLeft={false}
      overshootRight={false}
      renderRightActions={() => (
        <View style={styles.swipeAction}>
          <Ionicons
            name="trash-outline"
            size={20}
            color={Colors.text.primary}
          />
        </View>
      )}
      onSwipeableOpen={confirmRemove}
    >
      <View style={[styles.row, !isLast && styles.divider]}>
        <Pressable
          style={styles.details}
          onLongPress={onOpenDetails}
          accessibilityRole="button"
          accessibilityLabel={`${name}, hold to open details`}
        >
          <AppIcon
            value={icon}
            size={24}
            fallback="🍽️"
          />
          <View style={styles.text}>
            <Text
              style={styles.name}
              numberOfLines={1}
            >
              {name}
            </Text>
            <Text
              style={[styles.subtitle, warn && styles.warn]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          </View>
        </Pressable>
        <View style={styles.amountBox}>
          <TextInput
            style={styles.amount}
            value={amountText}
            onChangeText={onChangeAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={Colors.text.faint}
            selectTextOnFocus
          />
          {unit ? <Text style={styles.unit}>{unit}</Text> : null}
        </View>
        {onPickLog && (
          <Button
            variant="icon"
            style={styles.tight}
            onPress={onPickLog}
            accessibilityLabel={`Use a logged ${name}`}
          >
            <Ionicons
              name={logLinked ? 'receipt' : 'receipt-outline'}
              size={18}
              color={logLinked ? Colors.type.desirable : Colors.text.muted}
            />
          </Button>
        )}
        {showRemove && (
          <Button
            variant="icon"
            style={styles.tight}
            onPress={onRemove}
            accessibilityLabel={`Remove ${name}`}
          >
            <Ionicons
              name="close"
              size={18}
              color={Colors.text.muted}
            />
          </Button>
        )}
        {editing && (
          <>
            <Button
              variant="icon"
              style={styles.tight}
              onPress={() => onMove(-1)}
              disabled={isFirst}
              accessibilityLabel={`Move ${name} up`}
            >
              <Ionicons
                name="chevron-up"
                size={19}
                color={Colors.text.muted}
              />
            </Button>
            <Button
              variant="icon"
              style={styles.tight}
              onPress={() => onMove(1)}
              disabled={isLast}
              accessibilityLabel={`Move ${name} down`}
            >
              <Ionicons
                name="chevron-down"
                size={19}
                color={Colors.text.muted}
              />
            </Button>
          </>
        )}
      </View>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  swipeAction: { width: 72, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.cooldown.red },
  row: {
    backgroundColor: Colors.bg.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    minHeight: 50,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: Colors.border.default },
  details: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  text: { flex: 1, minWidth: 0 },
  name: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  subtitle: { color: Colors.text.muted, fontSize: 11, marginTop: 1 },
  tight: { minWidth: 30, minHeight: 34, paddingHorizontal: 1 },
  warn: { color: Colors.cooldown.yellow },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 8,
    flexShrink: 0,
  },
  amount: {
    minWidth: 44,
    // A web input doesn't shrink to its text, and would push the name off the row
    ...(Platform.OS === 'web' && { width: 56 }),
    height: 34,
    color: Colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
    padding: 0,
  },
  unit: { color: Colors.text.muted, fontSize: 11 },
});
