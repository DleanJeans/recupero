import { describe, expect, it } from 'vitest';
import { clearImageBackground, getClearedUri } from '../src/utils/image-clear.web';

const CLEAR = { tolerance: 40, fill: null };

describe('image-clear.web', () => {
  it('has nothing cached before any work', () => {
    expect(getClearedUri('https://example.com/a.png', CLEAR)).toBeNull();
  });

  it('skips pictures that only exist on the phone', async () => {
    expect(await clearImageBackground('file:///a.png', 'file:///a.png', CLEAR)).toBeNull();
  });

  it('falls back to null when the browser cannot load the picture', async () => {
    expect(await clearImageBackground('https://example.com/b.png', 'https://example.com/b.png', CLEAR)).toBeNull();
  });
});
