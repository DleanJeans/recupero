import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';
import { Button } from '../../../components/button';
import { Text, TextInput } from '../../../components/text';
import { readClipboardText } from '../../../utils/clipboard-utils';
import { Colors } from '../../../utils/colors';
import {
  getIdentitySearchUrl,
  type IdentityAnswer,
  MAX_DESCRIPTION,
  parseIdentityAnswer,
} from '../../../utils/identity-answer-utils';
import { AskGoogleModal } from './ask-google-modal';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  /** The form holds an answer: the card shrinks to a row with Undo. */
  filled: boolean;
  onAnswer: (answer: IdentityAnswer) => void;
  onUndo: () => void;
}

/**
 * Describe yourself in your own words and let Google's AI fill in the form. The phone reads the answer inside the app;
 * a browser tab can't read another one, so on web the answer is copied there and picked up here.
 */
export function DescribeCard({ value, onChangeText, filled, onAnswer, onUndo }: Props) {
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const used = useRef('');

  const take = (answer: IdentityAnswer) => {
    setAsking(false);
    setEditing(false);
    onAnswer(answer);
  };
  const takeRef = useRef(take);
  takeRef.current = take;

  const paste = async () => {
    const copied = await readClipboardText();
    const answer = parseIdentityAnswer(copied);
    if (!answer) {
      Alert.alert('No answer to paste', "Copy Google's whole answer, from “Identity” to “Avoid”, then try again.");
      return;
    }
    used.current = copied;
    take(answer);
  };

  // Web: back from the Google tab, use the answer copied there. Browsers that don't allow it have Paste answer.
  useEffect(() => {
    if (Platform.OS !== 'web' || !asking) return;
    const readCopied = async () => {
      const copied = await readClipboardText();
      const answer = copied === used.current ? null : parseIdentityAnswer(copied);
      if (!answer) return;
      used.current = copied;
      takeRef.current(answer);
    };
    window.addEventListener('focus', readCopied);
    return () => window.removeEventListener('focus', readCopied);
  }, [asking]);

  const ask = () => {
    if (Platform.OS === 'web') window.open(getIdentitySearchUrl(value), '_blank', 'noopener');
    setAsking(true);
  };

  if (asking && Platform.OS === 'web') {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Waiting for Google's answer</Text>
        <Text style={styles.hint}>
          Copy the answer in the Google tab, then come back here. If nothing fills in, press Paste answer. No AI
          Overview there? Press AI Mode.
        </Text>
        <View style={styles.buttons}>
          <Button
            variant="primary"
            onPress={paste}
            style={styles.button}
          >
            Paste answer
          </Button>
          <Button
            onPress={() => setAsking(false)}
            style={styles.button}
          >
            Cancel
          </Button>
        </View>
      </View>
    );
  }

  if (filled && !editing) {
    return (
      <View style={[styles.card, styles.done]}>
        <Text
          style={styles.doneText}
          numberOfLines={1}
        >
          Filled in from Google
        </Text>
        <Button
          size="sm"
          onPress={() => setEditing(true)}
        >
          Edit text
        </Button>
        <Button
          size="sm"
          onPress={onUndo}
        >
          Undo
        </Button>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Describe it in your own words</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder="What keeps happening, and who would you rather be?"
        placeholderTextColor={Colors.text.faint}
        maxLength={MAX_DESCRIPTION}
        multiline
        textAlignVertical="top"
        accessibilityLabel="Describe it in your own words"
      />
      <Button
        variant="primary"
        onPress={ask}
        disabled={value.trim() === ''}
        accessibilityLabel="Ask Google"
      >
        <View style={styles.ask}>
          <Ionicons
            name="logo-google"
            size={17}
            color={Colors.bg.dark}
          />
          <Text style={styles.askText}>Ask Google</Text>
        </View>
      </Button>
      {asking && (
        <AskGoogleModal
          description={value}
          onAnswer={take}
          onPaste={paste}
          onClose={() => setAsking(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.bg.card, borderRadius: 18, padding: 14, gap: 12 },
  title: { color: Colors.text.primary, fontSize: 16, fontWeight: '600' },
  hint: { color: Colors.text.light, fontSize: 14, lineHeight: 20 },
  input: {
    minHeight: 92,
    maxHeight: 180,
    color: Colors.text.primary,
    backgroundColor: Colors.bg.input,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 16,
    lineHeight: 22,
  },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  askText: { color: Colors.bg.dark, fontSize: 16, fontWeight: '700' },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingRight: 8 },
  doneText: { flex: 1, color: Colors.text.secondary, fontSize: 14 },
});
