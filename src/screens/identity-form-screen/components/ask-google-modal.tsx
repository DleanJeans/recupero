import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Button } from '../../../components/button';
import { FullScreenModal } from '../../../components/full-screen-modal';
import { IconTile } from '../../../components/icon-tile';
import { Text } from '../../../components/text';
import { Colors } from '../../../utils/colors';
import {
  ANSWER_READ_SCRIPT,
  type AnswerPage,
  getAnswerPageScript,
  parseAnswerPage,
} from '../../../utils/identity-answer-page';
import {
  getIdentityAiModeUrl,
  getIdentitySearchUrl,
  type IdentityAnswer,
  isAnswerComplete,
  parseIdentityAnswer,
} from '../../../utils/identity-answer-utils';
import { DEFAULT_IDENTITY_ICON, splitIdentityText } from '../../../utils/identity-utils';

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

/** Google inside the app, asked to turn the description into an identity. Shows what it read, for the user to confirm. */
export function AskGoogleModal({ description, onAnswer, onPaste, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [attempt, setAttempt] = useState(0);
  const [place, setPlace] = useState<AnswerPage['place']>('search');
  const [gaveUp, setGaveUp] = useState(false);
  const [answer, setAnswer] = useState<IdentityAnswer | null>(null);
  const webRef = useRef<WebView>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: every attempt gets its own time
  useEffect(() => {
    const timer = setTimeout(() => setGaveUp(true), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [attempt]);

  const readPage = (data: string) => {
    const page = parseAnswerPage(data);
    if (!page) return;
    setPlace(page.place);
    const read = parseIdentityAnswer(page.text);
    if (!read) return;
    if (isAnswerComplete(read)) webRef.current?.injectJavaScript(ANSWER_READ_SCRIPT);
    // The page is read over and over: only a change is worth drawing
    setAnswer(current => (JSON.stringify(current) === JSON.stringify(read) ? current : read));
  };

  const retry = () => {
    setAnswer(null);
    setPlace('search');
    setGaveUp(false);
    setAttempt(value => value + 1);
  };

  // An answer that Google left a line out of is offered only once waiting for the rest is over
  const ready = answer != null && (gaveUp || isAnswerComplete(answer)) ? answer : null;
  const stuck = gaveUp && !ready && place !== 'robot-check';
  return (
    <FullScreenModal
      title="Ask Google"
      onClose={onClose}
    >
      <WebView
        key={attempt}
        ref={webRef}
        source={{ uri: getIdentitySearchUrl(description) }}
        injectedJavaScript={getAnswerPageScript(getIdentityAiModeUrl(description))}
        onMessage={event => readPage(event.nativeEvent.data)}
        onError={() => setGaveUp(true)}
        setSupportMultipleWindows={false}
        style={styles.web}
      />
      <View style={[styles.footer, { paddingBottom: 14 + insets.bottom }]}>
        {ready ? (
          <View style={styles.status}>
            <IconTile
              value={ready.icon ?? DEFAULT_IDENTITY_ICON}
              size={46}
              radius={13}
              emojiSize={25}
            />
            <View style={styles.found}>
              <Text style={styles.prefix}>{splitIdentityText(ready.text).prefix}</Text>
              <Text
                style={styles.sentence}
                numberOfLines={2}
              >
                {splitIdentityText(ready.text).rest}
              </Text>
            </View>
            <Button
              variant="primary"
              onPress={() => onAnswer(ready)}
            >
              Use this
            </Button>
          </View>
        ) : (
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
        )}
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
  found: { flex: 1, minWidth: 0 },
  prefix: { color: Colors.text.light, fontSize: 13 },
  sentence: { color: Colors.text.primary, fontSize: 16, fontWeight: '600', lineHeight: 21 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
});
