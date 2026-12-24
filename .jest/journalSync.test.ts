import type { JournalPage } from '../src/types/journal';
import { planSync, SYNCED_KEYS, splitState } from '../src/utils/cloud-sync-records';
import { countJournalWords } from '../src/utils/journal-text-utils';

const KEY = 'recupero-journal';
const page = (text: string, startedAt: number): JournalPage => ({
  id: '2026-12-24',
  text,
  words: countJournalWords(text),
  writingMs: 0,
  startedAt,
  updatedAt: startedAt,
});
const records = (item: JournalPage) => splitState(KEY, { goal: 750, pages: [item] }, 0);
const itemText = (data: string | null | undefined) => (JSON.parse(data ?? '{}') as JournalPage).text;

describe('journal sync', () => {
  it('syncs each day as its own record', () => {
    expect(SYNCED_KEYS).toContain(KEY);
    expect(records(page('Hi', 1)).map(record => record.id)).toEqual([`${KEY}/pages/2026-12-24`, KEY]);
  });

  it('keeps what both devices wrote when both changed the day', () => {
    const base = planSync(records(page('start', 1)), [], {});
    const phone = records(page('start\nphone', 1));
    const web = records(page('start\nweb', 1));
    const plan = planSync(phone, web.slice(0, 1), base.hashes);
    expect(itemText(plan.apply[0].data)).toBe('start\nphone\nweb');
    expect(itemText(plan.push[0].data)).toBe('start\nphone\nweb');
    // The other device ends up with the same text
    const other = planSync(web, phone.slice(0, 1), base.hashes);
    expect(other.apply[0].data).toBe(plan.apply[0].data);
  });

  it("takes the other device's page when this one did not change", () => {
    const mine = records(page('start\nmore', 1));
    const { hashes } = planSync(mine, [], {});
    const plan = planSync(mine, records(page('start', 1)).slice(0, 1), hashes);
    expect(itemText(plan.apply[0].data)).toBe('start');
    expect(plan.push).toEqual([]);
  });
});
