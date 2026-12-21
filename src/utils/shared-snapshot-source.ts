/**
 * A value worked out once and shared by every component that reads it, instead of each one keeping its own copy and
 * its own timer. It is worked out again only when one of its inputs changes (compared item by item) or the shared
 * clock ticks. The clock runs only while something reads the value. Built for `useSyncExternalStore`.
 */
export interface SharedSnapshotOptions<I extends readonly unknown[], S> {
  /** The inputs, read fresh: a new array each call is fine, the items are compared one by one. */
  readInput: () => I;
  compute: (input: I, now: number) => S;
  /** Calls `onChange` whenever an input may have changed; returns the unsubscribe. */
  subscribeInputs: (onChange: () => void) => () => void;
  /** How often the clock ticks for these inputs (e.g. faster while a timer runs). */
  tickMs: (input: I) => number;
  now?: () => number;
}

export interface SharedSnapshotSource<S> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => S;
}

function sameItems(a: readonly unknown[], b: readonly unknown[] | undefined): boolean {
  if (!b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

export function createSharedSnapshotSource<I extends readonly unknown[], S>(
  options: SharedSnapshotOptions<I, S>,
): SharedSnapshotSource<S> {
  const clock = options.now ?? Date.now;
  const listeners = new Set<() => void>();
  let snapshot: { value: S; input: I; tick: number; at: number } | undefined;
  let tick = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  let timerMs: number | undefined;
  let unsubscribeInputs: (() => void) | undefined;

  const notify = () => {
    for (const listener of [...listeners]) listener();
  };

  const startClock = () => {
    const ms = options.tickMs(options.readInput());
    if (timer !== undefined && ms === timerMs) return;
    if (timer !== undefined) clearInterval(timer);
    timerMs = ms;
    timer = setInterval(() => {
      tick += 1;
      notify();
    }, ms);
  };

  const stopClock = () => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
    timerMs = undefined;
  };

  const getSnapshot = (): S => {
    const input = options.readInput();
    const now = clock();
    // With nobody reading, the clock is stopped, so a value older than one tick is worked out again.
    const stale =
      snapshot !== undefined && listeners.size === 0 && now - snapshot.at >= options.tickMs(input);
    if (snapshot === undefined || stale || snapshot.tick !== tick || !sameItems(input, snapshot.input)) {
      snapshot = { value: options.compute(input, now), input, tick, at: now };
    }
    return snapshot.value;
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (listeners.size === 1) {
      unsubscribeInputs = options.subscribeInputs(() => {
        // A timer starting or stopping changes how often the clock ticks.
        startClock();
        notify();
      });
      startClock();
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        unsubscribeInputs?.();
        unsubscribeInputs = undefined;
        stopClock();
      }
    };
  };

  return { subscribe, getSnapshot };
}
