import { createKeptScroll } from '../src/utils/kept-scroll-utils';

const scrolledTo = (y: number) => ({ nativeEvent: { contentOffset: { y } } });
const node = () => ({ scrollTo: vi.fn() });

describe('createKeptScroll', () => {
  it('returns a reopened list to where it was', () => {
    const list = createKeptScroll('reopen');
    list.ref(node());
    list.onContentSizeChange();
    list.onScroll(scrolledTo(240));
    list.ref(null);

    const reopened = node();
    list.ref(reopened);
    list.onContentSizeChange();
    expect(reopened.scrollTo).toHaveBeenCalledWith({ y: 240, animated: false });
  });

  it('restores only once, so later size changes do not move the list', () => {
    createKeptScroll('once').onScroll(scrolledTo(100));
    const list = createKeptScroll('once');
    const shown = node();
    list.ref(shown);
    list.onContentSizeChange();
    list.onContentSizeChange();
    expect(shown.scrollTo).toHaveBeenCalledTimes(1);
  });

  it('keeps each list apart', () => {
    createKeptScroll('first').onScroll(scrolledTo(80));
    const other = createKeptScroll('second');
    const shown = node();
    other.ref(shown);
    other.onContentSizeChange();
    expect(shown.scrollTo).not.toHaveBeenCalled();
  });
});
