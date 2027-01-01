import { formatCutoffHour, nextCutoffDraft } from '../src/utils/day-cutoff-utils';

describe('day cut-off draft', () => {
  it('keeps a changed hour as unsaved', () => {
    expect(nextCutoffDraft(6.8, 4)).toBe(7);
  });

  it('is nothing to save once dragged back to the saved hour', () => {
    expect(nextCutoffDraft(4.2, 4)).toBeNull();
  });

  it('stays inside the slider', () => {
    expect(nextCutoffDraft(-3, 4)).toBe(0);
    expect(nextCutoffDraft(20, 4)).toBe(8);
  });

  it('names the hour in both time formats', () => {
    expect(formatCutoffHour(0, '12h')).toBe('Midnight');
    expect(formatCutoffHour(4, '24h')).toBe('04:00');
  });
});
