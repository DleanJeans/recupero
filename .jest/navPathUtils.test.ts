import { isSameNavPath } from '../src/utils/nav-path-utils';

describe('isSameNavPath', () => {
  it('matches the same path', () => expect(isSameNavPath('/behavior-log/1', '/behavior-log/1')).toBe(true));
  it('ignores a trailing slash', () => expect(isSameNavPath('/home/', '/home')).toBe(true));
  it('treats root as home of nothing else', () => expect(isSameNavPath('/', '')).toBe(true));
  it('rejects a different screen', () => expect(isSameNavPath('/home', '/timer')).toBe(false));
  it('rejects different params', () => expect(isSameNavPath('/behavior-log/1', '/behavior-log/2')).toBe(false));
});
