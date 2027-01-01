import { redrawMap } from '../src/utils/map-redraw-utils';

describe('redrawMap', () => {
  it('resizes the map at one pixel narrower, then again at full width', () => {
    const box = { style: { right: '0px' } };
    const widths: string[] = [];
    let next: (() => void) | undefined;

    const frame = redrawMap(box, { resize: () => widths.push(box.style.right) }, callback => {
      next = callback;
      return 7;
    });
    next?.();

    expect(frame).toBe(7);
    expect(widths).toEqual(['1px', '0px']);
    expect(box.style.right).toBe('0px');
  });
});
