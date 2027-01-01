#!/usr/bin/env node
// Builds the journal editor (src/journal-editor/webview-entry.ts and CodeMirror) into one HTML page kept as a string in
// src/journal-editor/webview-page.generated.ts, which the phone's WebView loads without internet.
// Run after changing src/journal-editor or src/utils/journal-text-utils.ts, or updating CodeMirror:
//   node scripts/build-journal-editor.mjs
// A unit test (.jest/journalEditorBuild.test.ts) fails when the built page is older than its sources.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { journalEditorSourceHash } from './journal-editor-hash.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Vite comes with vitest; it isn't a dependency of its own
const require = createRequire(createRequire(import.meta.url).resolve('vitest/package.json'));
const { build } = await import(require.resolve('vite'));

const result = await build({
  root,
  configFile: false,
  logLevel: 'warn',
  build: {
    write: false,
    minify: true,
    // Android's WebView updates on its own; this is well behind what phones have
    target: 'chrome100',
    lib: { entry: path.join(root, 'src/journal-editor/webview-entry.ts'), formats: ['iife'], name: 'JournalEditor' },
  },
});
const [output] = Array.isArray(result) ? result : [result];
const code = output.output.find(chunk => chunk.type === 'chunk').code.replace(/<\/(script)/gi, '<\\/$1');

const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';img-src https: http: data: file:"><style>html,body,#editor{height:100%;margin:0;background:#121212}*{-webkit-tap-highlight-color:transparent}</style></head><body><div id="editor"></div><script>${code}</script></body></html>`;

const outFile = path.join(root, 'src/journal-editor/webview-page.generated.ts');
fs.writeFileSync(
  outFile,
  `// Built by scripts/build-journal-editor.mjs. Don't edit by hand.
export const JOURNAL_EDITOR_SOURCE_HASH = '${journalEditorSourceHash(root)}';
export const JOURNAL_EDITOR_PAGE = ${JSON.stringify(html)};
`,
);
// CI checks the format of every file
execFileSync(path.join(root, 'node_modules/.bin/biome'), ['format', '--write', outFile], { stdio: 'ignore' });
console.log(`Built the journal editor page (${Math.round(html.length / 1024)} KB)`);
