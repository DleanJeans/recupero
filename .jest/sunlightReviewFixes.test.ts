import { cutManualSessions, mergeSunlightPause } from '../src/utils/sunlight-utils';

const MIN = 60_000;

describe('cutting a stay out of a session you edited or started', () => {
  it('splits the session into the parts before and after', () => {
    const { manualSessions, deletedManualStarts } = cutManualSessions(
      [{ start: 0, end: 180 * MIN, lux: 500 }],
      [],
      { start: 30 * MIN, end: 120 * MIN },
      200 * MIN,
    );
    expect(manualSessions).toEqual([
      { start: 0, end: 30 * MIN, lux: 500 },
      { start: 120 * MIN, end: 180 * MIN, lux: 500 },
    ]);
    expect(deletedManualStarts).toEqual([]);
  });

  it('drops a session the stay covers, and keeps a running one going after it', () => {
    const covered = cutManualSessions([{ start: 10 * MIN, end: 50 * MIN }], [], { start: 0, end: 60 * MIN }, 90 * MIN);
    expect(covered).toEqual({ manualSessions: [], deletedManualStarts: [10 * MIN] });
    const running = cutManualSessions([{ start: 0 }], [], { start: 30 * MIN, end: 90 * MIN }, 90 * MIN);
    expect(running.manualSessions).toEqual([{ start: 0, end: 30 * MIN }, { start: 90 * MIN }]);
  });
});

describe('the pause of two saved copies', () => {
  const old = { pause: { start: 1, until: 9 }, pauseChangedAt: 1 };

  it('takes the newer change, also when it ended the pause', () => {
    expect(mergeSunlightPause(old, { pauseChangedAt: 2 }).pause).toBeUndefined();
    expect(mergeSunlightPause({ pauseChangedAt: 2 }, old).pause).toBeUndefined();
  });
});
