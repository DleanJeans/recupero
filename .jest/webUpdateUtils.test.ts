import { fetchDeployedWebBuildId, isNewWebBuild } from '../src/utils/web-update-utils';

describe('isNewWebBuild', () => {
  it('is true when the deployed id differs', () => {
    expect(isNewWebBuild('abc', 'def')).toBe(true);
  });
  it('is false when the ids match', () => {
    expect(isNewWebBuild('abc', 'abc')).toBe(false);
  });
  it('is false when either id is unknown', () => {
    expect(isNewWebBuild('', 'def')).toBe(false);
    expect(isNewWebBuild('abc', null)).toBe(false);
  });
});

describe('fetchDeployedWebBuildId', () => {
  const respond = (ok: boolean, body: unknown) => jest.fn().mockResolvedValue({ ok, json: async () => body });
  it('reads the id and skips the cache', async () => {
    const f = respond(true, { id: 'def' });
    await expect(fetchDeployedWebBuildId(f as never)).resolves.toBe('def');
    expect(f.mock.calls[0][0]).toMatch(/^\/build-id\.json\?t=/);
    expect(f.mock.calls[0][1]).toEqual({ cache: 'no-store' });
  });
  it('returns null on a bad response', async () => {
    await expect(fetchDeployedWebBuildId(respond(false, {}) as never)).resolves.toBeNull();
    await expect(fetchDeployedWebBuildId(respond(true, {}) as never)).resolves.toBeNull();
  });
});
