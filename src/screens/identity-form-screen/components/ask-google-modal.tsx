import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Button } from '../../../components/button';
import { FullScreenModal } from '../../../components/full-screen-modal';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import { type AnswerPage, getAnswerPageScript, parseAnswerPage } from '../../../utils/identity-answer-page';
import {
  getIdentityAiModeUrl,
  getIdentitySearchUrl,
  type IdentityAnswer,
  isAnswerComplete,
  parseIdentityAnswer,
} from '../../../utils/identity-answer-utils';

/** Past this the page is left for the user to copy from. It is still read meanwhile. */
const GIVE_UP_MS = 30_000;

const PLACE_STATUS: Record<AnswerPage['place'], string> = {
  search: "Reading Google's answer",
  'ai-mode': 'Reading the answer in AI Mode',
  'robot-check': "Google wants to know you're not a robot. Answer it and this goes on.",
};

interface Props {
  description: string;
  onAnswer: (answer: IdentityAnswer) => void;
  /** Uses the answer the user copied. */
  onPaste: () => void;
  onClose: () => void;
}

/** Google inside the app, asked to turn the description into an identity. Closes itself with the answer. */
export function AskGoogleModal({ description, onAnswer, onPaste, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [attempt, setAttempt] = useState(0);
  const [place, setPlace] = useState<AnswerPage['place']>('search');
  const [gaveUp, setGaveUp] = useState(false);
  const lastRead = useRef('');
  const partial = useRef<IdentityAnswer | null>(null);
  const done = useRef(false);

  const finish = (answer: IdentityAnswer) => {
    if (done.current) return;
    done.current = true;
    onAnswer(answer);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // biome-ignore lint/correctness/useExhaustiveDependencies: every attempt gets its own time
  useEffect(() => {
    const timer = setTimeout(() => {
      // Google left a line out: what there is beats asking the user to copy it
      if (partial.current) finishRef.current(partial.current);
      else setGaveUp(true);
    }, GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [attempt]);

  const readPage = (data: string) => {
    const page = parseAnswerPage(data);
    if (!page) return;
    setPlace(page.place);
    const answer = parseIdentityAnswer(page.text);
    partial.current = answer?.text.startsWith('who') ? answer : null;
    if (!answer || !isAnswerComplete(answer)) return;
    // The same twice in a row: it isn't being written any more
    const read = JSON.stringify(answer);
    if (read === lastRead.current) finish(answer);
    lastRead.current = read;
  };

  const retry = () => {
    lastRead.current = '';
    partial.current = null;
    setPlace('search');
    setGaveUp(false);
    setAttempt(value => value + 1);
  };

  const stuck = gaveUp && place !== 'robot-check';
  return (
    <FullScreenModal
      title="Ask Google"
      onClose={onClose}
    >
      <WebView
        key={attempt}
        source={{ uri: getIdentitySearchUrl(description) }}
        injectedJavaScript={getAnswerPageScript(getIdentityAiModeUrl(description))}
        onMessage={event => readPage(event.nativeEvent.data)}
        onError={() => setGaveUp(true)}
        setSupportMultipleWindows={false}
        style={styles.web}
      />
      <View style={[styles.footer, { paddingBottom: 14 + insets.bottom }]}>
        <View style={styles.status}>
          {stuck ? (
            <Ionicons
              name="alert-circle-outline"
              size={22}
              color={Colors.type.neutral}
            />
          ) : (
            <ActivityIndicator color={Colors.type.neutral} />
          )}
          <Text style={styles.statusText}>
            {stuck ? "Couldn't read the answer. Copy it above, then paste it here." : PLACE_STATUS[place]}
          </Text>
        </View>
        {stuck && (
          <View style={styles.buttons}>
            <Button
              onPress={retry}
              style={styles.button}
            >
              Try again
            </Button>
            <Button
              variant="primary"
              onPress={onPaste}
              style={styles.button}
            >
              Paste answer
            </Button>
          </View>
        )}
      </View>
    </FullScreenModal>
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: Colors.bg.primary },
  footer: {
    gap: 12,
    paddingTop: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: Colors.border.default,
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  statusText: { flex: 1, color: Colors.text.primary, fontSize: 15, lineHeight: 20 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
});
