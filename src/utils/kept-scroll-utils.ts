/** Where each list was last scrolled to, kept for as long as the app runs. */
const offsets = new Map<string, number>();

interface ScrollNode {
  scrollTo: (to: { y: number; animated: boolean }) => void;
}

/**
 * Props for a ScrollView that comes back where it was left after being closed and opened again. Lists with the same
 * `key` share a position.
 */
export function createKeptScroll(key: string) {
  let node: ScrollNode | null = null;
  let restored = false;
  return {
    ref: (next: ScrollNode | null) => {
      node = next;
      restored = false;
    },
    // The first size report means there is something to scroll
    onContentSizeChange: () => {
      if (restored || !node) return;
      restored = true;
      const y = offsets.get(key);
      if (y) node.scrollTo({ y, animated: false });
    },
    onScroll: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      offsets.set(key, event.nativeEvent.contentOffset.y);
    },
    scrollEventThrottle: 16,
  };
}
