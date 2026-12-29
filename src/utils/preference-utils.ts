/**
 * A person's preferences stay one text, a line per row, with the label written in front ("Like: iced coffee").
 * So what was typed before rows existed shows as rows, and sync and backups don't change.
 */
export const PREFERENCE_TAGS = ['Note', 'Like', 'Dislike', 'Gift', 'Allergy'] as const;

export type PreferenceTag = (typeof PREFERENCE_TAGS)[number];

export interface PreferenceRow {
  tag: PreferenceTag;
  text: string;
}

const TAGGED_LINE = /^(Like|Dislike|Gift|Allergy):[ \t]*(.*)$/;

export function parsePreferences(preferences: string): PreferenceRow[] {
  return preferences
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const match = line.match(TAGGED_LINE);
      return match ? { tag: match[1] as PreferenceTag, text: match[2] } : { tag: 'Note', text: line };
    });
}

/** Rows with nothing typed are left out. A note is written without a label. */
export function formatPreferences(rows: PreferenceRow[]): string {
  return rows
    .filter(row => row.text.trim())
    .map(row => (row.tag === 'Note' ? row.text.trim() : `${row.tag}: ${row.text.trim()}`))
    .join('\n');
}
