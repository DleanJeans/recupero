import React, { useCallback, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { useJournalEditorBridge } from '../../hooks/use-journal-editor-bridge';
import type { JournalEditorCommand, JournalEditorEvent } from '../../journal-editor/messages';
import { JOURNAL_EDITOR_PAGE } from '../../journal-editor/webview-page.generated';
import { Colors } from '../../utils/colors';
import type { JournalEditorProps } from './journal-editor.types';

const SOURCE = { html: JOURNAL_EDITOR_PAGE };
const ORIGINS = ['*'];

/** The journal's editor on the phone: the page built from src/journal-editor, inside a WebView. Needs no internet. */
export function JournalEditor({ date, refs, places, onEvent, ref }: JournalEditorProps) {
  const webView = useRef<WebView>(null);
  /** Bumped to make a new page when Android closed the old one to free memory. */
  const [round, setRound] = useState(0);
  const post = useCallback((command: JournalEditorCommand) => {
    // Android opens the keyboard only for the view that has the focus
    if (command.type === 'focus' || command.type === 'tool') webView.current?.requestFocus();
    webView.current?.postMessage(JSON.stringify(command));
  }, []);
  const receive = useJournalEditorBridge(date, refs, places, post, onEvent);
  useImperativeHandle(ref, () => ({ run: post }), [post]);

  const onMessage = (event: WebViewMessageEvent) => {
    let message: JournalEditorEvent;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    receive(message);
  };

  return (
    <WebView
      key={round}
      ref={webView}
      source={SOURCE}
      originWhitelist={ORIGINS}
      // The page never goes anywhere else
      onShouldStartLoadWithRequest={request => !/^https?:/i.test(request.url)}
      javaScriptEnabled
      onMessage={onMessage}
      onRenderProcessGone={() => setRound(current => current + 1)}
      keyboardDisplayRequiresUserAction={false}
      hideKeyboardAccessoryView
      overScrollMode="never"
      textZoom={100}
      setBuiltInZoomControls={false}
      style={styles.page}
      containerStyle={styles.page}
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Colors.bg.primary },
});
