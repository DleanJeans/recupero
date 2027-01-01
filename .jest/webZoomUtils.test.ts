import { getWheelZoomFactor, listenForZoom } from '../src/utils/web-zoom-utils';

/** An element that only remembers its listeners, placed 50 right and 30 down in the window. */
function fakeElement() {
  const listeners = new Map<string, (event: unknown) => void>();
  const element = {
    addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
    getBoundingClientRect: () => ({ left: 50, top: 30, width: 200, height: 100 }),
  };
  const fire = (type: string, fields: object) => {
    const event = { preventDefault: vi.fn(), ...fields };
    listeners.get(type)?.(event);
    return event;
  };
  return { element: element as unknown as HTMLElement, listeners, fire };
}

describe('getWheelZoomFactor', () => {
  it('zooms in going up and out going down', () => {
    expect(getWheelZoomFactor(-10)).toBeCloseTo(Math.exp(0.1));
    expect(getWheelZoomFactor(10)).toBeCloseTo(Math.exp(-0.1));
  });

  it('keeps a mouse wheel notch to one step, in pixels or lines', () => {
    expect(getWheelZoomFactor(-120)).toBeCloseTo(Math.exp(0.25));
    expect(getWheelZoomFactor(-3, 1)).toBeCloseTo(Math.exp(0.25));
  });
});

describe('listenForZoom', () => {
  it('takes Ctrl + wheel from the page and zooms at the pointer', () => {
    const { element, fire } = fakeElement();
    const onZoom = vi.fn();
    listenForZoom(element, onZoom);
    const event = fire('wheel', { ctrlKey: true, deltaY: -10, deltaMode: 0, clientX: 80, clientY: 70 });
    expect(event.preventDefault).toHaveBeenCalled();
    expect(onZoom).toHaveBeenCalledWith(Math.exp(0.1), { x: 30, y: 40 });
  });

  it('leaves a plain scroll alone', () => {
    const { element, fire } = fakeElement();
    const onZoom = vi.fn();
    listenForZoom(element, onZoom);
    const event = fire('wheel', { deltaY: -10, deltaMode: 0, clientX: 80, clientY: 70 });
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(onZoom).not.toHaveBeenCalled();
  });

  it('zooms by each step of a Safari pinch, once', () => {
    const { element, fire } = fakeElement();
    const onZoom = vi.fn();
    listenForZoom(element, onZoom);
    fire('gesturestart', {});
    fire('gesturechange', { scale: 1.2, clientX: 80, clientY: 70 });
    fire('wheel', { ctrlKey: true, deltaY: -10, deltaMode: 0, clientX: 80, clientY: 70 });
    fire('gesturechange', { scale: 1.5, clientX: 80, clientY: 70 });
    expect(onZoom.mock.calls.map(call => call[0])).toEqual([1.2, 1.5 / 1.2]);
  });

  it('leaves fingers on the screen to the map’s own pinch', () => {
    const { element, fire } = fakeElement();
    const onZoom = vi.fn();
    listenForZoom(element, onZoom);
    fire('touchstart', { touches: [{}, {}] });
    fire('gesturestart', {});
    const event = fire('gesturechange', { scale: 1.2 });
    expect(event.preventDefault).toHaveBeenCalled();
    expect(onZoom).not.toHaveBeenCalled();
  });

  it('stops listening', () => {
    const { element, listeners } = fakeElement();
    listenForZoom(element, vi.fn())();
    expect(listeners.size).toBe(0);
  });
});
