/** Reads the clipboard text. Resolves to '' when it is empty, the browser says no or this build lacks the clipboard. */
export async function readClipboardText(): Promise<string> {
  try {
    const Clipboard: typeof import('expo-clipboard') = require('expo-clipboard');
    return (await Clipboard.getStringAsync()).trim();
  } catch {
    return '';
  }
}
