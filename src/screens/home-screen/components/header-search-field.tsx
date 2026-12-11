import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Platform, Pressable, type TextInput as RNTextInput, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { isSearchShortcut } from '../../../utils/nav-layout-utils';

interface HeaderSearchFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  onClear: () => void;
}

/** Routines search as an always-visible field in the header on wide windows. "/" jumps into it on the web. */
export function HeaderSearchField({ value, onChangeText, onClear }: HeaderSearchFieldProps) {
  const inputRef = useRef<RNTextInput>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!isSearchShortcut(event, target?.tagName, target?.isContentEditable === true)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <View style={styles.field}>
      <Ionicons
        name="search"
        size={17}
        color={Colors.text.muted}
      />
      <TextInput
        ref={inputRef}
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder="Search behaviors"
        placeholderTextColor={Colors.text.faint}
        returnKeyType="search"
        onKeyPress={event => {
          if (event.nativeEvent.key === 'Escape') {
            onClear();
            inputRef.current?.blur();
          }
        }}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={onClear}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={8}
        >
          <Ionicons
            name="close-circle"
            size={18}
            color={Colors.text.muted}
          />
        </Pressable>
      ) : (
        Platform.OS === 'web' && (
          <View style={styles.kbd}>
            <Text style={styles.kbdText}>/</Text>
          </View>
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: Colors.bg.input,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  input: {
    flex: 1,
    color: Colors.text.primary,
    fontSize: 15,
    height: '100%',
    paddingVertical: 0,
    // Drop the browser's focus ring; the field itself is the affordance
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },
  kbd: {
    borderWidth: 1,
    borderColor: Colors.border.dim,
    borderRadius: 6,
    paddingHorizontal: 6,
  },
  kbdText: {
    color: Colors.text.muted,
    fontSize: 12,
  },
});
