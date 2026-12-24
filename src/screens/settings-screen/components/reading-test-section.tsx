import * as Clipboard from 'expo-clipboard';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppUsage } from '../../../../modules/app-usage';
import { Button } from '../../../components/button';
import { Text } from '../../../components/text';
import { useAppUsagePermission } from '../../../hooks/use-app-usage-permission';
import { useTick } from '../../../hooks/use-tick';
import { Colors } from '../../../utils/colors';
import { formatReadingTestReport, parseReadingTest, summarizeReadingTest } from '../../../utils/reading-test-utils';
import { formatClockDuration } from '../../../utils/time-utils';

const readResult = () => parseReadingTest(AppUsage?.getReadingTest?.() ?? '');

/** Reading test (REC-102): which chat and project names Recupero can see. Goes away once tracking is built. */
export function ReadingTestSection() {
  const { siteTracking } = useAppUsagePermission();
  const [result, setResult] = useState(readResult);
  const [copied, setCopied] = useState(false);
  const now = useTick(result.until > Date.now());
  const running = result.until > now;

  // Coming back from another app ticks the clock, which picks up what was read there.
  useEffect(() => {
    if (now) setResult(readResult());
  }, [now]);

  if (!AppUsage?.startReadingTest) return null;

  const start = () => {
    AppUsage?.startReadingTest?.();
    setCopied(false);
    setResult(readResult());
  };
  const stop = () => {
    AppUsage?.stopReadingTest?.();
    setResult(readResult());
  };
  const clear = () => {
    AppUsage?.clearReadingTest?.();
    setCopied(false);
    setResult(readResult());
  };
  const copy = async () => {
    await Clipboard.setStringAsync(formatReadingTestReport(result.screens));
    setCopied(true);
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>SCREEN READING TEST</Text>
      <View style={styles.card}>
        <Text style={styles.body}>
          For 10 minutes, notes the top bar of WhatsApp, Messenger, Claude and Claude Duet. Skips the message list and
          anything you type.
        </Text>
        {siteTracking ? (
          <Button
            variant={running ? undefined : 'primary'}
            size="sm"
            onPress={running ? stop : start}
          >
            {running ? `Stop (${formatClockDuration(result.until - now)} left)` : 'Start test'}
          </Button>
        ) : (
          <>
            <Text style={styles.note}>Turn on "Recupero app & website watcher" in Accessibility first.</Text>
            <Button
              size="sm"
              onPress={() => AppUsage?.openAccessibilitySettings()}
            >
              Open accessibility settings
            </Button>
          </>
        )}
        {(running || result.screens.length > 0) &&
          summarizeReadingTest(result.screens).map(app => (
            <View key={app.packageName}>
              <Text style={styles.app}>{app.label}</Text>
              {app.names.map(name => (
                <Text
                  key={name}
                  style={styles.found}
                  numberOfLines={1}
                >
                  ✓ {name}
                </Text>
              ))}
              {app.others.map(text => (
                <Text
                  key={text}
                  style={styles.note}
                  numberOfLines={2}
                >
                  Saw: {text}
                </Text>
              ))}
              {app.screens === 0 && <Text style={styles.note}>Nothing yet. Open it and look at a chat.</Text>}
            </View>
          ))}
        {result.screens.length > 0 && (
          <>
            <View style={styles.buttons}>
              <Button
                size="sm"
                onPress={copy}
              >
                {copied ? 'Copied' : 'Copy report'}
              </Button>
              <Button
                size="sm"
                onPress={clear}
              >
                Delete
              </Button>
            </View>
            <Text style={styles.note}>
              The report hides people's names and numbers. Claude chat and project titles stay readable. Results older
              than a day are deleted when you open Settings.
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 24, marginHorizontal: 16 },
  sectionTitle: {
    color: Colors.text.faint,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: { backgroundColor: Colors.bg.card, borderRadius: 8, padding: 14, gap: 10 },
  body: { color: Colors.text.secondary, fontSize: 14 },
  app: { color: Colors.text.primary, fontSize: 14, fontWeight: '600' },
  found: { color: Colors.type.desirable, fontSize: 13 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  note: { color: Colors.text.muted, fontSize: 12 },
});
