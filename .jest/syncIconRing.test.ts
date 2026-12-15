import { readFileSync } from 'fs';

describe('SyncIcon ring', () => {
  it('keeps the syncing ring well clear of the cloud icon', () => {
    const src = readFileSync('src/components/sync-indicator.tsx', 'utf8');
    expect(src).toContain('size={size + 9}');
  });
});
