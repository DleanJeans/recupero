import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CueSectionLabel } from '../../../components/cues/cue-section-label';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';

interface MealFormSectionProps {
  /** "tabs": a label row and the card. "fold": a card whose header folds it to a one-line summary. */
  layout: 'tabs' | 'fold';
  title: string;
  /** Shown on the folded header, e.g. "7 · 2826.5 g raw". */
  summary?: string;
  open?: boolean;
  onToggle?: () => void;
  /** Small text buttons such as "Edit" and "+ Step". */
  actions?: React.ReactNode;
  /** Shown above the card, e.g. the macro chip. */
  above?: React.ReactNode;
  children: React.ReactNode;
}

/** One section of the Cook a meal screen, drawn for the chosen layout. */
export function MealFormSection({
  layout,
  title,
  summary,
  open = true,
  onToggle,
  actions,
  above,
  children,
}: MealFormSectionProps) {
  if (layout === 'tabs') {
    return (
      <View
        key="tabs"
        style={styles.section}
      >
        <View style={styles.labelRow}>
          <CueSectionLabel>{title}</CueSectionLabel>
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
        {above}
        <View style={styles.card}>{children}</View>
      </View>
    );
  }
  return (
    <View
      key="fold"
      style={styles.card}
    >
      <Pressable
        style={styles.header}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}${summary ? `, ${summary}` : ''}`}
      >
        <Ionicons
          name={open ? 'chevron-down' : 'chevron-forward'}
          size={16}
          color={Colors.text.muted}
        />
        <Text style={styles.title}>{title}</Text>
        {summary ? (
          <Text
            style={styles.summary}
            numberOfLines={1}
          >
            {summary}
          </Text>
        ) : null}
      </Pressable>
      {open && (actions || above) ? (
        <View style={styles.foldBar}>
          <View style={styles.foldAbove}>{above}</View>
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
      ) : null}
      {open && <View style={styles.foldBody}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8, borderWidth: 0 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 16, flexShrink: 0 },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 50 },
  title: { color: Colors.text.primary, fontSize: 15, fontWeight: '700', flexShrink: 0 },
  summary: { flex: 1, color: Colors.text.muted, fontSize: 12, textAlign: 'right' },
  foldBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 8, gap: 8 },
  foldAbove: { flex: 1 },
  foldBody: { borderTopWidth: 1, borderTopColor: Colors.border.default },
});
