import { isNewerThanInstall, pickLatestRelease, releasePrefixForChannel } from '../src/utils/new-apk-utils';

const r = (name: string, at: string) => ({ name, html_url: `https://x/${name}`, published_at: at });

describe('new-apk-utils', () => {
  it('maps channels to release prefixes', () => {
    expect(releasePrefixForChannel('preview')).toBe('recupero-dev-preview-');
    expect(releasePrefixForChannel('production')).toBeNull();
  });

  it('picks the newest release of the right kind', () => {
    const list = [
      r('recupero-dev-preview-2', '2026-12-04T00:00:00Z'),
      r('recupero-dev-3', '2026-12-05T00:00:00Z'),
      r('recupero-dev-preview-1', '2026-11-01T00:00:00Z'),
    ];
    expect(pickLatestRelease(list, 'recupero-dev-preview-')?.name).toBe('recupero-dev-preview-2');
    expect(pickLatestRelease(list, 'recupero-dev-')?.name).toBe('recupero-dev-3');
  });

  it('compares with the install time', () => {
    const rel = pickLatestRelease([r('recupero-dev-preview-2', '2026-12-04T00:00:00Z')], 'recupero-dev-preview-')!;
    expect(isNewerThanInstall(rel, new Date('2026-11-30T00:00:00Z'))).toBe(true);
    expect(isNewerThanInstall(rel, new Date('2026-12-05T00:00:00Z'))).toBe(false);
    expect(isNewerThanInstall(rel, null)).toBe(false);
  });
});
