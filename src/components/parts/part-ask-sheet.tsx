import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PART_QUESTIONS } from '../../data/parts-guide';
import { usePartsStore } from '../../store/parts-store';
import type { PartQuestion } from '../../types/part';
import { Button } from '../button';
import { SheetDialog } from '../sheet-dialog';
import { Text } from '../text';
import { OwnWordsInput } from './own-words-input';

interface PartAskSheetProps {
  partId: string;
  question: PartQuestion;
  onClose: () => void;
}

/** Asks a part one question that is still open. No answer is fine: it rests for a few days. */
export function PartAskSheet({ partId, question, onClose }: PartAskSheetProps) {
  const part = usePartsStore(state => state.parts.find(one => one.id === partId));
  const updatePart = usePartsStore(state => state.updatePart);
  const [answer, setAnswer] = useState('');
  if (!part) return null;
  const text = answer.trim();
  return (
    <SheetDialog
      title={`Ask ${part.name}`}
      onClose={onClose}
    >
      <Text style={styles.question}>{PART_QUESTIONS[question].question}</Text>
      <Text style={styles.hint}>{PART_QUESTIONS[question].hint(part.name)}</Text>
      <OwnWordsInput
        value={answer}
        onChangeText={setAnswer}
        placeholder="What came up"
      />
      <View style={styles.row}>
        <Button
          style={styles.half}
          onPress={() => {
            updatePart(partId, { askedAt: Date.now() });
            onClose();
          }}
        >
          Nothing came
        </Button>
        <Button
          variant="primary"
          style={[styles.half, !text && styles.off]}
          disabled={!text}
          onPress={() => {
            updatePart(partId, { [question]: text });
            onClose();
          }}
        >
          Save
        </Button>
      </View>
    </SheetDialog>
  );
}

const styles = StyleSheet.create({
  question: { color: '#fff', fontSize: 18, lineHeight: 24, fontWeight: '700' },
  hint: { color: '#c4c4c4', fontSize: 15, lineHeight: 21 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, flexBasis: 0, paddingHorizontal: 8 },
  off: { opacity: 0.4 },
});
