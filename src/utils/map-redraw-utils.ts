/** What of the web map's box and of the map itself a redraw needs. */
interface MapBox {
  style: { right: string };
}
interface ResizableMap {
  resize: () => void;
}

/**
 * Makes the web map measure and draw itself again, the way dragging the sidebar does (REC-170): the map could stay
 * skewed until its box really changed size, so the box gets one pixel narrower for a frame. Returns the frame's id.
 */
export function redrawMap(box: MapBox, map: ResizableMap, nextFrame: (callback: () => void) => number): number {
  box.style.right = '1px';
  map.resize();
  return nextFrame(() => {
    box.style.right = '0px';
    map.resize();
  });
}
