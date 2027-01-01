import {
  describeHoursPerDay,
  getChangePerUnit,
  getDashesAlong,
  getDotsAlong,
  getGapBridges,
  movingAverageTrend,
  simplifyPolyline,
  splitAtBreaks,
} from '../src/utils/chart-utils';

describe('simplifyPolyline', () => {
  it('keeps short lines as they are', () => {
    expect(simplifyPolyline([{ x: 0, y: 0 }])).toEqual([{ x: 0, y: 0 }]);
    expect(
      simplifyPolyline([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ]),
    ).toHaveLength(2);
  });

  it('collapses a straight decay into one stroke', () => {
    const points = Array.from({ length: 50 }, (_, i) => ({ x: i * 2, y: 10 + i * 0.5 }));
    expect(simplifyPolyline(points)).toEqual([points[0], points[49]]);
  });

  it('keeps the corners of a refill jump', () => {
    const points = [
      { x: 0, y: 50 },
      { x: 10, y: 60 },
      { x: 20, y: 70 },
      { x: 20, y: 10 },
      { x: 30, y: 20 },
      { x: 40, y: 30 },
    ];
    expect(simplifyPolyline(points)).toEqual([points[0], points[2], points[3], points[5]]);
  });
});

describe('movingAverageTrend', () => {
  const DAY = 24 * 3_600_000;
  // Sawtooth: builds from 0 to 10 over each day, drops back at midnight.
  const saw = Array.from({ length: 7 }, (_, d) => [
    { x: d * DAY, y: 0 },
    { x: (d + 1) * DAY - 1, y: 10 },
  ]).flat();

  it('flattens a daily sawtooth to its mean', () => {
    const trend = movingAverageTrend(saw, DAY);
    const middle = trend.filter(p => p.x > 2 * DAY && p.x < 5 * DAY);
    expect(middle.length).toBeGreaterThan(5);
    for (const p of middle) expect(p.y).toBeGreaterThan(4);
    for (const p of middle) expect(p.y).toBeLessThan(6);
  });

  it('spans the whole range and follows a slow rise', () => {
    const rise = [
      { x: 0, y: 0 },
      { x: 10 * DAY, y: 100 },
    ];
    const trend = movingAverageTrend(rise, DAY);
    expect(trend[0].x).toBe(0);
    expect(trend[trend.length - 1].x).toBe(10 * DAY);
    expect(trend[trend.length - 1].y).toBeGreaterThan(95);
    expect(trend[Math.floor(trend.length / 2)].y).toBeCloseTo(50, 0);
  });

  it('returns short input unchanged', () => {
    expect(movingAverageTrend([{ x: 1, y: 2 }], DAY)).toEqual([{ x: 1, y: 2 }]);
  });
});

describe('movingAverageTrend edges', () => {
  const DAY = 24 * 3_600_000;
  it('does not jump up at the end when the raw line ends on a climb', () => {
    const saw = Array.from({ length: 6 }, (_, d) => [
      { x: d * DAY, y: 2 },
      { x: (d + 1) * DAY - 1, y: 10 },
    ]).flat();
    // Ends mid-climb.
    const points = [...saw, { x: 6 * DAY, y: 2 }, { x: 6.4 * DAY, y: 6 }];
    const trend = movingAverageTrend(points, DAY);
    const last = trend[trend.length - 1].y;
    const before = trend[trend.length - 4].y;
    expect(Math.abs(last - before)).toBeLessThan(1);
  });
});

describe('gaps in a line', () => {
  const points = [
    { x: 0, y: 1, breakBefore: true },
    { x: 1, y: 2 },
    { x: 5, y: 9, breakBefore: true },
    { x: 6, y: 10 },
  ];

  it('bridges from the last point before a gap to the first one after it, and nothing else', () => {
    expect(splitAtBreaks(getGapBridges(points))).toEqual([
      [
        { x: 1, y: 2, breakBefore: true },
        { x: 5, y: 9, breakBefore: false },
      ],
    ]);
    expect(getGapBridges(points.slice(0, 2))).toEqual([]);
  });

  it('spaces the dots evenly between the ends, even on an upright line', () => {
    expect(getDotsAlong({ x: 0, y: 0 }, { x: 0, y: 24 }, 6).map(dot => dot.y)).toEqual([6, 12, 18]);
    expect(getDotsAlong({ x: 0, y: 0 }, { x: 0, y: 4 }, 6)).toEqual([]);
  });
});

describe('getChangePerUnit', () => {
  it('averages the rise over the whole line', () => {
    expect(
      getChangePerUnit(
        [
          { x: 0, y: 16 },
          { x: 10, y: 30 },
          { x: 40, y: 20 },
        ],
        10,
      ),
    ).toBe(1);
  });

  it('leaves gaps out, with the jump across them', () => {
    expect(
      getChangePerUnit(
        [
          { x: 0, y: 10 },
          { x: 10, y: 12 },
          { x: 100, y: 30, breakBefore: true },
          { x: 110, y: 26 },
        ],
        10,
      ),
    ).toBe(-1);
  });

  it('gives nothing for a line shorter than one unit', () => {
    expect(
      getChangePerUnit(
        [
          { x: 0, y: 1 },
          { x: 5, y: 2 },
        ],
        10,
      ),
    ).toBeUndefined();
    expect(getChangePerUnit([], 10)).toBeUndefined();
  });
});

describe('describeHoursPerDay', () => {
  it('signs the number and says which way it goes', () => {
    expect(describeHoursPerDay(1)).toEqual({ text: '+1h/day', direction: 'up' });
    expect(describeHoursPerDay(-1.24)).toEqual({ text: '-1.2h/day', direction: 'down' });
    expect(describeHoursPerDay(-0.04)).toEqual({ text: '0h/day', direction: 'flat' });
  });
});

describe('getDashesAlong', () => {
  it('cuts a straight line into even dashes, the last one cut short', () => {
    const dashes = getDashesAlong(
      [
        { x: 0, y: 0 },
        { x: 13, y: 0 },
      ],
      6,
      4,
    );
    expect(dashes.map(([a, b]) => [a.x, b.x])).toEqual([
      [0, 6],
      [10, 13],
    ]);
  });

  it('keeps the rhythm around a corner', () => {
    const dashes = getDashesAlong(
      [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 4, y: 10 },
      ],
      6,
      4,
    );
    expect(dashes).toEqual([
      [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
      ],
      [
        { x: 4, y: 0 },
        { x: 4, y: 2 },
      ],
      [
        { x: 4, y: 6 },
        { x: 4, y: 10 },
      ],
    ]);
  });

  it('draws nothing without a line', () => {
    expect(getDashesAlong([], 6, 4)).toEqual([]);
    expect(
      getDashesAlong(
        [
          { x: 1, y: 1 },
          { x: 1, y: 1 },
        ],
        6,
        4,
      ),
    ).toEqual([]);
  });
});
