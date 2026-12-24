// Hash of everything the built journal editor page is made from, shared by the build and its unit test.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SOURCES = [
  'src/journal-editor/core.ts',
  'src/journal-editor/messages.ts',
  'src/journal-editor/theme.ts',
  'src/journal-editor/webview-entry.ts',
  'src/utils/journal-text-utils.ts',
];
const PACKAGES = ['@codemirror/commands', '@codemirror/state', '@codemirror/view'];

export function journalEditorSourceHash(root) {
  const hash = createHash('sha256');
  for (const file of SOURCES) hash.update(fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n'));
  for (const name of PACKAGES) {
    hash.update(JSON.parse(fs.readFileSync(path.join(root, 'node_modules', name, 'package.json'), 'utf8')).version);
  }
  return hash.digest('hex').slice(0, 16);
}
