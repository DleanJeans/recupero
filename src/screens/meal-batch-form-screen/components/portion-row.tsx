import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface PortionRowProps {
  label: string;
  amountText: string;
  unit: string;
  /** A log was saved for this portion: shown crossed out. */
  logged: boolean;
  /** Crossed off by hand with the tick box. */
  done: boolean;
  onToggleDone: () => void;
  /** A line under the row, e.g. the macros of this portion size. */
  footer?: string;
  /** Undefined until the batch exists (it is created with the Create batch button). */
  onLog?: () => void;
  onChangeAmount: (text: string) => void;
  onRemove: () => void;
}

/** One weighed portion of the cooked meal, with a button to log eating it. */
export function PortionRow({
  label,
  amountText,
  unit,
  logged,
  done,
  onToggleDone,
  onLog,
  onChangeAmount,
  onRemove,
  footer,
}: PortionRowProps) {
  const crossed = logged || done;
  return (
    <View style={styles.divider}>
      <View style={[styles.row, crossed && styles.rowLogged]}>
        <Pressable
          onPress={onToggleDone}
          disabled={logged}
          hitSlop={8}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: crossed, disabled: logged }}
          accessibilityLabel={`${label} eaten`}
        >
          <Ionicons
            name={crossed ? 'checkbox' : 'square-outline'}
            size={24}
            color={crossed ? '#4ade80' : Colors.text.muted}
          />
        </Pressable>
        <Text
          style={[styles.label, crossed && styles.crossed]}
          numberOfLines={1}
        >
          {label}
        </Text>
        <View style={styles.amountBox}>
          <TextInput
            style={[styles.amount, crossed && styles.crossed]}
            value={amountText}
            onChangeText={onChangeAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={Colors.text.faint}
            selectTextOnFocus
          />
          {unit ? <Text style={styles.unit}>{unit}</Text> : null}
        </View>
        <View style={styles.spacer} />
        {logged ? (
          <View style={styles.loggedTag}>
            <Ionicons
              name="checkmark-circle"
              size={18}
              color="#4ade80"
            />
            <Text
              style={styles.loggedText}
              numberOfLines={1}
            >
              Logged
            </Text>
          </View>
        ) : (
          onLog &&
          !done && (
            <Button
              variant="primary"
              size="sm"
              onPress={onLog}
              style={styles.logButton}
              accessibilityLabel={`Log ${label}`}
            >
              Log
            </Button>
          )
        )}
        <Button
          variant="icon"
          style={styles.tight}
          onPress={onRemove}
          accessibilityLabel={`Remove ${label}`}
        >
          <Ionicons
            name="close"
            size={20}
            color={Colors.text.muted}
          />
        </Button>
      </View>
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingLeft: 10,
    paddingRight: 2,
    minHeight: 50,
  },
  footer: { color: Colors.text.muted, fontSize: 12, paddingLeft: 42, paddingBottom: 8, marginTop: -4 },
  rowLogged: { opacity: 0.6 },
  label: { color: Colors.text.primary, fontSize: 14, fontWeight: '600', flexShrink: 0, minWidth: 70 },
  divider: { borderBottomWidth: 1, borderBottomColor: Colors.border.default },
  crossed: { textDecorationLine: 'line-through', color: Colors.text.muted },
  amountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.bg.input,
    borderRadius: 8,
    paddingHorizontal: 8,
  },
  amount: {
    minWidth: 52,
    height: 36,
    color: Colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
    padding: 0,
  },
  unit: { color: Colors.text.muted, fontSize: 12 },
  spacer: { flex: 1 },
  logButton: { minHeight: 34, justifyContent: 'center', paddingVertical: 0, paddingHorizontal: 16 },
  loggedTag: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  loggedText: { color: '#4ade80', fontSize: 12, fontWeight: '700' },
  tight: { minWidth: 32, paddingHorizontal: 2 },
});
