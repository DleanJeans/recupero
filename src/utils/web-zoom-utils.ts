/** The most one wheel event counts for, so a notch of a mouse wheel is a step like a zoom button, not a jump. */
const MAX_STEP = 25;
/** How many pixels a line counts for, in browsers that report the wheel in lines. */
const LINE_HEIGHT = 16;

/** How much one Ctrl + wheel event zooms by. A trackpad pinch arrives as these too. */
export function getWheelZoomFactor(deltaY: number, deltaMode = 0): number {
  const pixels = deltaMode === 1 ? deltaY * LINE_HEIGHT : deltaY;
  return Math.exp(-Math.max(-MAX_STEP, Math.min(MAX_STEP, pixels)) / 100);
}

/** Safari reports a trackpad pinch as its own event, with the scale since the pinch began. */
type SafariGestureEvent = Event & { scale: number; clientX?: number; clientY?: number };

/**
 * Takes the browser's page zoom over on one element: Ctrl (or Cmd) + wheel and a trackpad pinch call `onZoom` with
 * the factor and the point of the element they happened at. Fingers on a screen are left to the element's own pinch.
 * Returns how to stop.
 */
export function listenForZoom(
  element: HTMLElement,
  onZoom: (factor: number, at: { x: number; y: number }) => void,
): () => void {
  let pinching = false;
  let touching = false;
  let lastScale = 1;
  const zoom = (factor: number, clientX: number | undefined, clientY: number | undefined) => {
    const box = element.getBoundingClientRect();
    onZoom(factor, {
      x: clientX === undefined ? box.width / 2 : clientX - box.left,
      y: clientY === undefined ? box.height / 2 : clientY - box.top,
    });
  };
  const wheel = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    if (!pinching) zoom(getWheelZoomFactor(event.deltaY, event.deltaMode), event.clientX, event.clientY);
  };
  const gestureStart = (event: Event) => {
    event.preventDefault();
    pinching = true;
    lastScale = 1;
  };
  const gestureChange = (event: Event) => {
    event.preventDefault();
    const { scale, clientX, clientY } = event as SafariGestureEvent;
    if (touching || !scale) return;
    zoom(scale / lastScale, clientX, clientY);
    lastScale = scale;
  };
  const gestureEnd = (event: Event) => {
    event.preventDefault();
    pinching = false;
  };
  const touch = (event: TouchEvent) => {
    touching = event.touches.length > 0;
  };
  const listeners = [
    ['wheel', wheel],
    ['gesturestart', gestureStart],
    ['gesturechange', gestureChange],
    ['gestureend', gestureEnd],
    ['touchstart', touch],
    ['touchend', touch],
    ['touchcancel', touch],
  ] as [string, EventListener][];
  // Not passive, or the browser zooms the page anyway
  for (const [type, listener] of listeners) element.addEventListener(type, listener, { passive: false });
  return () => {
    for (const [type, listener] of listeners) element.removeEventListener(type, listener);
  };
}
