vi.mock('react-native', () => ({ Alert: { alert: vi.fn() } }));

import { hasLogDraftChanges, type LogDraft } from '../src/utils/log-draft-utils';

const NOON = 12 * 3600;
const END_OF_DAY = 24 * 3600 - 60;
const opened: LogDraft = {
  date: '2026-12-30',
  startSeconds: NOON - 600,
  endSeconds: NOON,
  notes: '',
  metadataValues: { protein: '20' },
  typedFormulaKeys: ['kcal'],
  cues: ['mood:good', 'place:home'],
  stackedLogs: [{ behaviorId: 'water', metadataValues: { ml: '250' } }],
  queueLeftOutIds: [],
};
const changed = (patch: Partial<LogDraft>, maxSeconds = END_OF_DAY) =>
  hasLogDraftChanges({ ...opened, ...patch }, opened, maxSeconds);

describe('hasLogDraftChanges', () => {
  it('sees nothing on a form that was only opened', () => {
    expect(changed({})).toBe(false);
  });

  it('ignores what makes no difference to the log', () => {
    expect(changed({ notes: '  ' })).toBe(false);
    expect(changed({ metadataValues: { protein: '20', fat: '' } })).toBe(false);
    expect(changed({ cues: ['place:home', 'mood:good'] })).toBe(false);
    expect(changed({ subId: undefined })).toBe(false);
  });

  it('ignores a future time that the form pulled back to now by itself', () => {
    expect(changed({ endSeconds: NOON - 60, startSeconds: NOON - 600 }, NOON - 60)).toBe(false);
  });

  it('sees every field you can fill in', () => {
    const edits: Partial<LogDraft>[] = [
      { notes: 'Felt good' },
      { date: '2026-12-29' },
      { startSeconds: NOON - 1200 },
      { endSeconds: NOON - 60 },
      { metadataValues: { protein: '25' } },
      { metadataValues: {} },
      { typedFormulaKeys: [] },
      { cues: ['place:home'] },
      { subId: 'legs' },
      { stackedLogs: [] },
      { stackedLogs: [{ behaviorId: 'water', metadataValues: { ml: '500' } }] },
      { queueLeftOutIds: ['stretch'] },
    ];
    for (const edit of edits) expect([edit, changed(edit)]).toEqual([edit, true]);
  });
});
