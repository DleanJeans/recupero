import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Button } from '../../../components/button';
import { FullScreenModal } from '../../../components/full-screen-modal';
import { Text } from '../../../components/text';
import { useBehaviorStore } from '../../../store/behavior-store';
import { useDeadlockStore } from '../../../store/deadlock-store';
import {
  applyProbeMessage,
  type BlitzApiProgress,
  EMPTY_PROBE,
  formatProbeReport,
  getBlitzProfileUrl,
  looksLikeChallenge,
  PROBE_AFTER_SCRIPT,
  PROBE_BEFORE_SCRIPT,
  probeBlitzApi,
} from '../../../utils/blitz-probe-utils';
import { Colors } from '../../../utils/colors';
import { DESKTOP_MODE_SCRIPT, DESKTOP_USER_AGENT } from '../../../utils/image-search-utils';
import { BlitzMatchPreview } from './blitz-match-preview';

interface BlitzProbeModalProps {
  accountId: string;
  onClose: () => void;
}

/** Experiment: opens the player's Blitz profile in a WebView and reports what the page loads, to see if scraping it works. */
export function BlitzProbeModal({ accountId, onClose }: BlitzProbeModalProps) {
  const insets = useSafeAreaInsets();
  const url = getBlitzProfileUrl(accountId);
  const [probe, setProbe] = useState(EMPTY_PROBE);
  const [desktop, setDesktop] = useState(false);
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState(false);
  const [api, setApi] = useState<BlitzApiProgress>();
  const behaviorId = useDeadlockStore(state => state.behaviorId);
  const behavior = useBehaviorStore(state => state.behaviors.find(b => b.id === behaviorId));
  const [apiBusy, setApiBusy] = useState(false);

  const restart = (nextDesktop: boolean) => {
    setDesktop(nextDesktop);
    setProbe(EMPTY_PROBE);
    setCopied(false);
    setRun(value => value + 1);
  };

  const copy = async () => {
    const report = formatProbeReport(url, probe);
    await Clipboard.setStringAsync(api ? `${report}\n\nDirect API test:\n${api.lines.join('\n')}` : report);
    setCopied(true);
  };

  const testApi = async () => {
    setApiBusy(true);
    setCopied(false);
    setApi({ lines: ['Starting…'], matches: [] });
    try {
      await probeBlitzApi(accountId, setApi);
    } catch (error) {
      setApi(current => ({
        lines: [...(current?.lines ?? []), `Failed: ${error instanceof Error ? error.message : String(error)}`],
        matches: current?.matches ?? [],
      }));
    }
    setApiBusy(false);
  };

  const challenge = probe.dom ? looksLikeChallenge(`${probe.dom.title} ${probe.dom.text}`) : false;

  return (
    <FullScreenModal
      title="Blitz scrape test"
      onClose={onClose}
    >
      <View style={[styles.body, { paddingBottom: 12 + insets.bottom }]}>
        <View style={styles.web}>
          <WebView
            key={`${run}-${desktop ? 'desktop' : 'mobile'}`}
            source={{ uri: url }}
            userAgent={desktop ? DESKTOP_USER_AGENT : undefined}
            injectedJavaScriptBeforeContentLoaded={
              desktop ? `${DESKTOP_MODE_SCRIPT}\n${PROBE_BEFORE_SCRIPT}` : PROBE_BEFORE_SCRIPT
            }
            injectedJavaScript={PROBE_AFTER_SCRIPT}
            onMessage={event => setProbe(current => applyProbeMessage(current, event.nativeEvent.data))}
            setSupportMultipleWindows={false}
            style={styles.web}
          />
        </View>
        <View style={styles.actions}>
          <Button
            variant="secondary"
            size="sm"
            onPress={() => restart(!desktop)}
          >
            {desktop ? 'Use mobile site' : 'Use desktop site'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onPress={testApi}
            disabled={apiBusy}
          >
            {apiBusy ? 'Testing…' : 'Test direct API'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onPress={copy}
          >
            {copied ? 'Copied' : 'Copy report'}
          </Button>
        </View>
        <ScrollView contentContainerStyle={styles.report}>
          {api ? (
            <>
              <Text style={styles.snippet}>{api.lines.join('\n')}</Text>
              <BlitzMatchPreview
                behavior={behavior}
                matches={api.matches}
              />
            </>
          ) : null}
          <Text
            style={styles.line}
          >{`Page text: ${probe.dom ? `${probe.dom.textLength} chars` : 'waiting (up to 12 s)…'}`}</Text>
          {probe.dom ? <Text style={styles.line}>{`Title: ${probe.dom.title}`}</Text> : null}
          {challenge ? <Text style={styles.warn}>Looks like a bot check page.</Text> : null}
          {probe.dom ? <Text style={styles.snippet}>{probe.dom.text.slice(0, 600)}</Text> : null}
          <Text style={styles.line}>{`Network calls seen: ${probe.net.length}`}</Text>
          {probe.net.map((entry, index) => (
            <Text
              key={`${index}-${entry.url}`}
              style={styles.net}
              numberOfLines={2}
            >
              {`${entry.status} ${entry.size}B ${entry.url}`}
            </Text>
          ))}
        </ScrollView>
      </View>
    </FullScreenModal>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: 16, gap: 10 },
  web: { height: 240, borderRadius: 10, overflow: 'hidden', backgroundColor: Colors.bg.card },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  report: { gap: 6, paddingBottom: 16 },
  line: { color: Colors.text.secondary, fontSize: 13 },
  warn: { color: Colors.status.dangerLight, fontSize: 13, fontWeight: '700' },
  snippet: { color: Colors.text.muted, fontSize: 12, lineHeight: 17 },
  net: { color: Colors.text.faint, fontSize: 11 },
});
