import { getImageSearchUrl } from '../src/utils/image-search-utils';

describe('getImageSearchUrl', () => {
  it('builds a Google Images search link for a new browser tab', () => {
    expect(getImageSearchUrl(' coffee cup ')).toBe('https://www.google.com/search?tbm=isch&q=coffee%20cup');
  });
});
