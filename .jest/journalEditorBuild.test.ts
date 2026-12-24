import path from 'node:path';
import { journalEditorSourceHash } from '../scripts/journal-editor-hash.mjs';
import { JOURNAL_EDITOR_PAGE, JOURNAL_EDITOR_SOURCE_HASH } from '../src/journal-editor/webview-page.generated';

describe('the built journal editor page', () => {
  it('is up to date (run node scripts/build-journal-editor.mjs after changing the editor)', () => {
    expect(JOURNAL_EDITOR_SOURCE_HASH).toBe(journalEditorSourceHash(path.resolve(__dirname, '..')));
  });

  it('is one page that loads nothing from the internet', () => {
    expect(JOURNAL_EDITOR_PAGE.match(/<\/script>/g)).toHaveLength(1);
    expect(JOURNAL_EDITOR_PAGE).toContain("default-src 'none'");
  });
});
