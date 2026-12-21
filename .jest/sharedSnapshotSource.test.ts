import { createSharedSnapshotSource } from '../src/utils/shared-snapshot-source';

function setup() {
  const state = { a: [1], running: false };
  const inputListeners = new Set<() => void>();
  let computes = 0;
  let now = 1_000;
  const source = createSharedSnapshotSource({
    readInput: () => [state.a, state.running] as const,
    compute: (input, at) => {
      computes += 1;
      return { sum: input[0].reduce((x, y) => x + y, 0), at };
    },
    subscribeInputs: onChange => {
      inputListeners.add(onChange);
      return () => inputListeners.delete(onChange);
    },
    tickMs: input => (input[1] ? 5_000 : 60_000),
    now: () => now,
  });
  const change = (next: Partial<typeof state>) => {
    Object.assign(state, next);
    for (const listener of inputListeners) listener();
  };
  return {
    source,
    change,
    inputListeners,
    computes: () => computes,
    advance: (ms: number) => {
      now += ms;
      vi.advanceTimersByTime(ms);
    },
  };
}

describe('createSharedSnapshotSource', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('works the value out once for many readers', () => {
    const t = setup();
    t.source.subscribe(() => {});
    t.source.subscribe(() => {});
    const first = t.source.getSnapshot();
    expect(t.source.getSnapshot()).toBe(first);
    expect(t.computes()).toBe(1);
  });

  it('keeps the same value when an unrelated change is reported', () => {
    const t = setup();
    const listener = vi.fn();
    t.source.subscribe(listener);
    const first = t.source.getSnapshot();
    t.change({});
    expect(listener).toHaveBeenCalledTimes(1);
    expect(t.source.getSnapshot()).toBe(first);
    expect(t.computes()).toBe(1);
  });

  it('works it out again when an input changes', () => {
    const t = setup();
    t.source.subscribe(() => {});
    t.source.getSnapshot();
    t.change({ a: [1, 2] });
    expect(t.source.getSnapshot().sum).toBe(3);
    expect(t.computes()).toBe(2);
  });

  it('ticks every minute, and every 5 s while a timer runs', () => {
    const t = setup();
    const listener = vi.fn();
    t.source.subscribe(listener);
    t.advance(59_000);
    expect(listener).not.toHaveBeenCalled();
    t.advance(1_000);
    expect(listener).toHaveBeenCalledTimes(1);
    const before = t.source.getSnapshot();
    expect(before.at).toBe(61_000);
    t.change({ running: true });
    listener.mockClear();
    t.advance(5_000);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(t.source.getSnapshot()).not.toBe(before);
  });

  it('stops its clock and input listeners when nobody reads', () => {
    const t = setup();
    const listener = vi.fn();
    const unsubscribe = t.source.subscribe(listener);
    expect(t.inputListeners.size).toBe(1);
    unsubscribe();
    expect(t.inputListeners.size).toBe(0);
    t.advance(120_000);
    expect(listener).not.toHaveBeenCalled();
  });

  it('gives a fresh value after a quiet spell with no readers', () => {
    const t = setup();
    const first = t.source.getSnapshot();
    t.advance(30_000);
    expect(t.source.getSnapshot()).toBe(first);
    t.advance(30_000);
    expect(t.source.getSnapshot()).not.toBe(first);
  });
});
