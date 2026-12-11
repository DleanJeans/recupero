import { formatDocumentTitle } from '../src/utils/document-title-utils';

describe('formatDocumentTitle', () => {
  it('uses the tab names for Home and Day', () => {
    expect(formatDocumentTitle('Home')).toBe('Routines | Recupero');
    expect(formatDocumentTitle('Day')).toBe('Stats | Recupero');
  });
  it('appends the app name to other screens', () => {
    expect(formatDocumentTitle('Cues')).toBe('Cues | Recupero');
    expect(formatDocumentTitle('Tasks')).toBe('Tasks | Recupero');
  });
  it('splits CamelCase route names', () => {
    expect(formatDocumentTitle('BehaviorLog')).toBe('Behavior Log | Recupero');
  });
  it('falls back to the app name', () => {
    expect(formatDocumentTitle(undefined)).toBe('Recupero');
  });
});
