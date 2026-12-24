import { createJournalEditor } from './core';
import type { JournalEditorCommand } from './messages';

/** Starts the editor inside the phone's WebView. Built into webview-page.generated.ts by scripts/build-journal-editor.mjs. */

const app = (window as unknown as { ReactNativeWebView: { postMessage: (data: string) => void } }).ReactNativeWebView;
const root = document.getElementById('editor');

if (root) {
  const editor = createJournalEditor(root, event => app.postMessage(JSON.stringify(event)));
  const onMessage = (event: Event) => {
    try {
      editor.run(JSON.parse((event as MessageEvent<string>).data) as JournalEditorCommand);
    } catch (error) {
      console.warn('Journal editor message failed', error);
    }
  };
  // Android delivers messages on document, iOS on window
  document.addEventListener('message', onMessage);
  window.addEventListener('message', onMessage);
}
