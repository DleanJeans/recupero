import type { BehaviorEntry, LogEntry } from '../src/types/behavior';
import {
  DEFAULT_PROJECT_TIME,
  getOverlapMs,
  getProjectBehaviorChoices,
  getProjectColumns,
  getProjectLogRows,
  getProjectPieces,
  getProjects,
  getProjectTimeSpan,
  getProjectTotals,
  getTodayProjectMs,
  mixColors,
  NO_PROJECT,
  type ProjectTimeSettings,
  resolveProjectKey,
} from '../src/utils/project-time-utils';
import { SUB_NO_XP_COLOR } from '../src/utils/sub-behavior-utils';
import { formatHours } from '../src/utils/time-utils';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY0 = new Date(2026, 11, 30).getTime();
const at = (hour: number, minute = 0) => DAY0 + hour * HOUR + minute * MIN;

let nextId = 0;
const log = (from: number, to: number | undefined, subId?: string, auto = false): LogEntry => ({
  id: `log${nextId++}`,
  timestamp: from,
  endTimestamp: to,
  subId,
  ...(auto ? { source: 'app-usage' as const } : {}),
});
const behavior = (id: string, subs: string[], logs: LogEntry[] = [], extra: Partial<BehaviorEntry> = {}) =>
  ({
    id,
    name: id,
    logs,
    subBehaviors: subs.map(name => ({ id: `${id}:${name}`, name, xp: true })),
    ...extra,
  }) as unknown as BehaviorEntry;
const auto = { autoTrackApp: { packageName: 'x', label: 'X', syncedUntil: 0 } };
const settings = (patch: Partial<ProjectTimeSettings> = {}): ProjectTimeSettings => ({
  ...DEFAULT_PROJECT_TIME,
  ...patch,
});
const msOf = (behaviors: BehaviorEntry[], patch: Partial<ProjectTimeSettings> = {}) =>
  Object.fromEntries(
    getProjectTotals(getProjectPieces(behaviors, settings(patch)), at(0), at(24)).map(total => [
      total.key,
      total.ms / MIN,
    ]),
  );

describe('which behaviors count (REC-155)', () => {
  it('joins behaviors that share a project name, archived too, automatic ones first', () => {
    const choices = getProjectBehaviorChoices(
      [
        behavior('dev', ['App Dev Tools', 'Recupero'], [], { archivedAt: 5 }),
        behavior('claude', ['recupero '], [], auto),
        behavior('reading', ['Novels']),
        behavior('walk', []),
      ],
      settings(),
    );
    expect(choices.map(choice => [choice.behavior.id, choice.on])).toEqual([
      ['claude', true],
      ['dev', true],
      ['reading', false],
    ]);
  });
  it("doesn't join behaviors that only share Other", () => {
    const choices = getProjectBehaviorChoices(
      [behavior('a', ['One', 'Other']), behavior('b', ['Two', 'Others'])],
      settings(),
    );
    expect(choices.some(choice => choice.on)).toBe(false);
  });
  it('goes by what was switched by hand', () => {
    const choices = getProjectBehaviorChoices(
      [behavior('a', ['One']), behavior('b', ['One']), behavior('c', ['Three'])],
      settings({ behaviors: { b: false, c: true } }),
    );
    expect(choices.map(choice => choice.on)).toEqual([true, false, true]);
  });
});

describe('projects', () => {
  it('has one entry per name, with its own colour', () => {
    const projects = getProjects(
      [behavior('a', ['Recupero', 'Site']), behavior('b', ['Lyrics', 'recupero'])],
      settings(),
    );
    expect(projects.map(project => project.label)).toEqual(['Recupero', 'Site', 'Lyrics']);
    expect(new Set(projects.map(project => project.color)).size).toBe(3);
  });
  it('takes a colour from a behavior where the sub earns XP, over the grey of a time-only one', () => {
    const timeOnly = behavior('a', ['Recupero']);
    timeOnly.subBehaviors = [{ id: 'a:Recupero', name: 'Recupero', xp: false }];
    const [project] = getProjects([timeOnly, behavior('b', ['Recupero'])], settings());
    expect(project.color).not.toBe(SUB_NO_XP_COLOR);
  });
  it('joins names said to be the same, and lists them', () => {
    const behaviors = [
      behavior('a', ['Lyricsionary'], [log(at(1), at(2), 'a:Lyricsionary')]),
      behavior('b', ['Lyrics app'], [log(at(3), at(4), 'b:Lyrics app')]),
    ];
    const sameAs = { lyricsapp: 'lyricsionary' };
    expect(getProjects(behaviors, settings({ sameAs }))).toMatchObject([
      { key: 'lyricsionary', label: 'Lyricsionary', alsoNamed: [{ key: 'lyricsapp', label: 'Lyrics app' }] },
    ]);
    expect(msOf(behaviors, { sameAs })).toEqual({ lyricsionary: 120 });
  });
  it('follows chains, stops at loops and ignores names every object has', () => {
    expect(resolveProjectKey('a', { a: 'b', b: 'c' })).toBe('c');
    expect(resolveProjectKey('a', { a: 'b', b: 'a' })).toBe('a');
    expect(resolveProjectKey('constructor', {})).toBe('constructor');
  });
});

describe('adding up time', () => {
  it('adds the same project over behaviors, and time with no project last', () => {
    const behaviors = [
      behavior(
        'claude',
        ['Recupero', 'Other'],
        [log(at(1), at(2), 'claude:Recupero', true), log(at(3), at(9), 'claude:Other', true)],
      ),
      behavior('dev', ['Recupero'], [log(at(10), at(12), 'dev:Recupero'), log(at(13), undefined, 'dev:Recupero')]),
    ];
    expect(msOf(behaviors)).toEqual({ recupero: 180, [NO_PROJECT]: 360 });
    const totals = getProjectTotals(getProjectPieces(behaviors, settings()), at(0), at(24));
    expect(totals.map(total => total.key)).toEqual(['recupero', NO_PROJECT]);
    expect(totals[0].byBehavior).toEqual({ claude: HOUR, dev: 2 * HOUR });
  });
  it('counts an overlap once: the automatic log stays whole, the one by hand keeps the rest', () => {
    const behaviors = [
      behavior('dev', ['Recupero', 'Lyrics'], [log(at(14), at(16), 'dev:Recupero')]),
      behavior('claude', ['Recupero', 'Lyrics'], [log(at(14, 30), at(15), 'claude:Lyrics', true)]),
    ];
    expect(msOf(behaviors)).toEqual({ recupero: 90, lyrics: 30 });
    expect(msOf(behaviors, { countTwice: true })).toEqual({ recupero: 120, lyrics: 30 });
    const pieces = getProjectPieces(behaviors, settings());
    expect(getOverlapMs(behaviors, pieces, at(0), at(24))).toBe(30 * MIN);
  });
  it('uses the project of a log by hand over automatic time that has none', () => {
    const behaviors = [
      behavior('claude', ['Recupero'], [log(at(14, 30), at(15, 30), undefined, true)]),
      behavior('dev', ['Recupero'], [log(at(14), at(15), 'dev:Recupero')]),
    ];
    expect(msOf(behaviors)).toEqual({ recupero: 60, [NO_PROJECT]: 30 });
  });
  it('never counts a minute twice or loses one, whatever the logs', () => {
    let seed = 7;
    const random = (max: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % max;
    };
    const names = ['One', 'Two'];
    const behaviors = ['a', 'b', 'c'].map((id, index) =>
      behavior(
        id,
        names,
        Array.from({ length: 60 }, () => {
          const start = random(1300);
          const name = names[random(3)];
          return log(at(0, start), at(0, start + 1 + random(130)), name && `${id}:${name}`, index < 2);
        }),
      ),
    );
    const minutes = new Set<number>();
    for (const { logs } of behaviors) {
      for (const { timestamp, endTimestamp } of logs) {
        for (let t = timestamp; t < (endTimestamp as number); t += MIN) minutes.add(t);
      }
    }
    const pieces = getProjectPieces(behaviors, settings());
    expect(pieces.reduce((sum, piece) => sum + piece.end - piece.start, 0)).toBe(minutes.size * MIN);
    const sorted = [...pieces].sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i].start).toBeGreaterThanOrEqual(sorted[i - 1].end);
  });
});

describe('dates', () => {
  const now = at(15);
  const span = (range: 'day' | 'week' | 'month' | 'all', offset = 0, firstTs?: number) =>
    getProjectTimeSpan(range, offset, now, firstTs, 0, true);

  it('names each range', () => {
    expect(span('day').title).toBe('Today');
    expect(span('day', -1).title).toBe('Yesterday');
    expect(span('week').title).toBe('Dec 24 to Dec 30');
    expect(span('month', -1).title).toBe('November 2026');
    expect(span('all', 0, new Date(2026, 7, 3, 9).getTime()).title).toBe('Since Aug 3, 2026');
  });
  it('has touching columns over the whole range', () => {
    const first = new Date(2025, 2, 20).getTime();
    for (const result of [span('day'), span('week', -3), span('month', -2), span('all', 0, first)]) {
      expect(result.buckets[0].from).toBe(result.from);
      expect(result.buckets[result.buckets.length - 1].to).toBe(result.to);
      result.buckets.slice(1).forEach((bucket, i) => expect(bucket.from).toBe(result.buckets[i].to));
    }
    expect(span('month', -1).buckets).toHaveLength(30);
    expect(span('all', 0, first).buckets).toHaveLength(22);
    expect(span('all').buckets).toHaveLength(1);
  });
  it('starts days at the day cut-off', () => {
    const late = getProjectTimeSpan('day', 0, at(2), undefined, 4, false);
    expect(late.from).toBe(at(4) - 24 * HOUR);
    expect(late.buckets[0].label).toBe('04:00');
  });
  it('splits a project over the columns', () => {
    const behaviors = [behavior('dev', ['Recupero'], [log(at(9, 30), at(12, 30), 'dev:Recupero')])];
    const columns = getProjectColumns(getProjectPieces(behaviors, settings()), 'recupero', span('day').buckets);
    expect(columns.map(column => column.total / MIN)).toEqual([0, 0, 0, 0, 30, 120, 30, 0, 0, 0, 0, 0]);
  });
});

describe('the logs of a project', () => {
  it('lists every behavior newest first under its day, with what another log already counted', () => {
    const behaviors = [
      behavior('claude', ['Recupero'], [log(at(14, 30), at(15), 'claude:Recupero', true)]),
      behavior('dev', ['Recupero'], [log(at(14), at(16), 'dev:Recupero'), log(at(-20), at(-19), 'dev:Recupero')]),
    ];
    const rows = getProjectLogRows(getProjectPieces(behaviors, settings()), 'recupero', at(-48), at(24), 0);
    expect(rows).toMatchObject([
      { type: 'day', label: 'Wed, Dec 30', ms: 2 * HOUR },
      { type: 'log', behaviorId: 'claude', ms: 30 * MIN, countedMs: 0 },
      { type: 'log', behaviorId: 'dev', ms: 90 * MIN, countedMs: 30 * MIN },
      { type: 'day', label: 'Tue, Dec 29', ms: HOUR },
      { type: 'log', behaviorId: 'dev', ms: HOUR, countedMs: 0 },
    ]);
  });
});

describe('small helpers', () => {
  it('writes long times in hours, not days', () => {
    expect(formatHours(139 * HOUR + 20 * MIN)).toBe('139h 20m');
    expect(formatHours(2 * HOUR)).toBe('2h');
    expect(formatHours(59.6 * MIN)).toBe('1h');
    expect(formatHours(20_000)).toBe('<1m');
    expect(formatHours(0)).toBe('0m');
  });
  it('mixes a colour into the card', () => {
    expect(mixColors('#ffffff', '#000000', 0.5)).toBe('#808080');
    expect(mixColors('red', '#000000', 0.5)).toBe('red');
  });
});

describe("today's total in the sidebar", () => {
  const two = (logsA: LogEntry[], logsB: LogEntry[] = []) => [
    behavior('a', ['App'], logsA),
    behavior('b', ['App'], logsB),
  ];
  const today = (behaviors: BehaviorEntry[]) => getTodayProjectMs(behaviors, settings(), at(20), 4);

  it('adds up today over the counted behaviors, overlaps once', () => {
    const behaviors = two(
      [log(at(9), at(10), 'a:App'), log(at(-20), at(-19), 'a:App')],
      [log(at(9, 30), at(11), 'b:App')],
    );
    expect(today(behaviors)).toBe(2 * HOUR);
  });

  it('is 0 with nothing logged today', () => {
    expect(today(two([log(at(-20), at(-19), 'a:App')]))).toBe(0);
  });

  it('is missing when no behavior counts', () => {
    expect(today([behavior('a', ['App'], [log(at(9), at(10), 'a:App')])])).toBeUndefined();
  });
});
