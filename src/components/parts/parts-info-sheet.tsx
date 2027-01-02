import React from 'react';
import { StyleSheet } from 'react-native';
import { PART_TEXT } from '../../utils/part-styles';
import { Button } from '../button';
import { SheetDialog } from '../sheet-dialog';
import { Text } from '../text';
import { PartKinds } from './part-kinds';

interface PartsInfoSheetProps {
  /** 'how' explains the whole map, 'you' the yellow circle. */
  topic: 'how' | 'you';
  onClose: () => void;
}

/** What the map means, for someone new to IFS. */
export function PartsInfoSheet({ topic, onClose }: PartsInfoSheetProps) {
  if (topic === 'you') {
    return (
      <SheetDialog
        title="This is you"
        onClose={onClose}
      >
        <Text style={styles.text}>
          In IFS, Self is who’s left when the parts give you some room. You can tell by how it feels: calm, curious,
          clear, connected, confident, creative, brave, compassionate.
        </Text>
        <Text style={styles.text}>The yellow lines get brighter each time you sit with a part.</Text>
      </SheetDialog>
    );
  }
  return (
    <SheetDialog
      title="How it works"
      onClose={onClose}
    >
      <Text style={styles.text}>
        Nobody is just one voice. Internal Family Systems (IFS) treats the voices as a family you can get to know.
      </Text>
      <PartKinds />
      <Text style={styles.text}>
        There are no bad parts, even when what they do causes trouble. The goal isn’t to get rid of them. It’s that they
        trust you enough to relax.
      </Text>
      <Text style={styles.text}>This helps you look around on your own. It doesn’t replace therapy.</Text>
      <Button
        variant="primary"
        onPress={onClose}
      >
        Got it
      </Button>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({ text: { color: PART_TEXT, fontSize: 15, lineHeight: 22 } });
