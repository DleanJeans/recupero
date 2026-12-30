import { PATCH_NOTES } from '../src/data/patch-notes';
import {
  filterPatchNotesForPlatform,
  formatPatchNotesDate,
  formatPatchNotesTicket,
  isPatchNotesOwner,
  patchNotesItemText,
  patchNotesTicketUrl,
  splitAtPhrase,
} from '../src/utils/patch-notes-utils';

describe('patch notes', () => {
  it('lists days newest first with valid unique dates and no empty days', () => {
    const dates = PATCH_NOTES.map(day => day.date);
    dates.forEach(date => expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/));
    expect(new Set(dates).size).toBe(dates.length);
    expect([...dates].sort().reverse()).toEqual(dates);
    PATCH_NOTES.forEach(day => expect(day.items.length).toBeGreaterThan(0));
    const texts = PATCH_NOTES.flatMap(day => day.items.map(patchNotesItemText));
    expect(new Set(texts).size).toBe(texts.length);
  });

  it('gives every new note a ticket code', () => {
    PATCH_NOTES.filter(day => day.date > '2026-12-30')
      .flatMap(day => day.items)
      .forEach(item => expect(typeof item === 'string' ? undefined : item.ticket).toBeTruthy());
    PATCH_NOTES.flatMap(day => day.items).forEach(item => {
      if (typeof item !== 'string' && item.ticket) expect(item.ticket).toMatch(/^REC-\d+( REC-\d+)*$/);
    });
  });

  it('keeps a ticket code on one line', () => {
    expect(formatPatchNotesTicket('REC-28 REC-32')).toBe('REC-\u206028 REC-\u206032');
  });

  it('shows ticket codes to the owner only', () => {
    expect(isPatchNotesOwner(' DLeanJeans@gmail.com ')).toBe(true);
    expect(isPatchNotesOwner('someone@gmail.com')).toBe(false);
    expect(isPatchNotesOwner(null)).toBe(false);
  });

  it('links a ticket code to Plane', () => {
    expect(patchNotesTicketUrl('REC-150')).toBe('https://app.plane.so/lyricsionary/browse/REC-150/');
  });

  it('formats dates in local calendar terms', () => {
    expect(formatPatchNotesDate('2026-11-15')).toBe('Sun, Nov 15, 2026');
  });
});

describe('splitAtPhrase', () => {
  it('splits around the first match and returns null when missing', () => {
    expect(splitAtPhrase('Open Needs settings now', 'Needs settings')).toEqual({
      before: 'Open ',
      match: 'Needs settings',
      after: ' now',
    });
    expect(splitAtPhrase('Nothing here', 'Needs settings')).toBeNull();
    expect(splitAtPhrase('Nothing here')).toBeNull();
  });

  it('every linkPhrase appears in its bullet text', () => {
    PATCH_NOTES.flatMap(day => day.items).forEach(item => {
      if (typeof item !== 'string' && item.linkPhrase) expect(item.text).toContain(item.linkPhrase);
    });
  });
});

describe('filterPatchNotesForPlatform', () => {
  const days = [
    { date: '2026-01-02', items: [{ text: 'web only', web: true }] },
    { date: '2026-01-01', items: ['both', { text: 'web too', web: true }] },
  ];
  it('hides web-only notes and empty days on mobile', () => {
    expect(filterPatchNotesForPlatform(days, false)).toEqual([{ date: '2026-01-01', items: ['both'] }]);
  });
  it('keeps everything on web', () => {
    expect(filterPatchNotesForPlatform(days, true)).toBe(days);
  });
  it('no note text starts with "On web"', () => {
    PATCH_NOTES.flatMap(day => day.items).forEach(item => expect(patchNotesItemText(item)).not.toMatch(/^On web/));
  });
});
