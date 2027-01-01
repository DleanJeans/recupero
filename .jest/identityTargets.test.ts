import type { BehaviorEntry, Category, LogEntry } from '../src/types/behavior';
import type { Identity } from '../src/types/identity';
import { matchHabits } from '../src/utils/identity-answer-utils';
import { getIdentityFills } from '../src/utils/identity-fill-utils';
import { formatTargetGoal, getDailyTargets, getTargetVotes, makeTargetVoter } from '../src/utils/identity-target-utils';
import { getIdentityVotes } from '../src/utils/identity-utils';

const CUTOFF = 4;
const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
const meal = (id: string, day: number, hour: number, protein: number, extra: Partial<LogEntry> = {}): LogEntry => ({
  id,
  timestamp: at(day, hour),
  metadata: { protein },
  ...extra,
});
const behavior = (id: string, logs: LogEntry[], categoryId = 'food') =>
  ({ id, name: id, type: 'neutral', categoryId, logs }) as unknown as BehaviorEntry;
const food = (dailyGoal?: number): Category => ({
  id: 'food',
  name: 'Food',
  emoji: '🍽️',
  metadataFields: [
    { key: 'protein', label: 'Protein', unit: 'g', dailyGoal },
    { key: 'calories', label: 'Calories', dailyGoal: 2000 },
    { key: 'note', label: 'Price' },
  ],
});
const voter = makeTargetVoter('food', 'protein');

describe('a daily target', () => {
  it('votes once for each day that reaches it, at the log that did', () => {
    const behaviors = [
      behavior('egg', [meal('e1', 1, 8, 60), meal('e2', 2, 8, 60), meal('e3', 3, 23, 90)]),
      // Past midnight still belongs to the 3rd
      behavior('chicken', [meal('c1', 1, 12, 90), meal('c1b', 1, 19, 50), meal('c3', 4, 1, 60)]),
      behavior('other', [meal('o2', 2, 9, 500)], 'else'),
    ];
    const votes = getTargetVotes(voter, behaviors, [food(150)], CUTOFF);
    expect(votes.map(({ timestamp, reachedBy }) => [timestamp, reachedBy])).toEqual([
      [at(1, 12), { behaviorId: 'chicken', logId: 'c1' }],
      [at(4, 1), { behaviorId: 'chicken', logId: 'c3' }],
    ]);
    expect(getTargetVotes(voter, behaviors, [food(200)], CUTOFF)).toHaveLength(1);
    expect(getTargetVotes(voter, behaviors, [food()], CUTOFF)).toEqual([]);
    expect(getTargetVotes(voter, behaviors, [], CUTOFF)).toEqual([]);
  });

  it("leaves out an ingredient's numbers, which the meal has", () => {
    const logs = [meal('a', 1, 8, 100), meal('b', 1, 9, 100, { batchBehaviorId: 'soup' })];
    expect(getTargetVotes(voter, [behavior('egg', logs)], [food(150)], CUTOFF)).toEqual([]);
  });

  it('counts next to behaviors and fills the bar with the log that reached it', () => {
    const before = [behavior('egg', [meal('a', 1, 8, 100)])];
    const after = [behavior('egg', [meal('a', 1, 8, 100), meal('b', 1, 12, 50)])];
    const identity = { id: 'me', voters: [voter] } as unknown as Identity;
    const fill = (previous: BehaviorEntry[], current: BehaviorEntry[]) =>
      getIdentityFills(
        [identity],
        { behaviors: previous, cravings: [] },
        { behaviors: current, cravings: [] },
        at(1, 13),
        CUTOFF,
        [food(150)],
      );
    expect(fill(before, after)).toMatchObject([{ identityId: 'me', behaviorId: 'egg', from: 0, to: 1, todayTo: 1 }]);
    expect(fill([behavior('egg', [])], before)).toEqual([]);
    const both = getIdentityVotes([voter, { behaviorId: 'egg', mode: 'log' }], after, [], CUTOFF, [food(150)]);
    expect(new Set(both.map(({ id }) => id)).size).toBe(3);
  });

  it('lists the fields with a goal', () => {
    expect(getDailyTargets([food(150)]).map(({ field }) => field.label)).toEqual(['Protein', 'Calories']);
    expect(formatTargetGoal(food(150).metadataFields![0])).toBe('150g');
  });
});

describe("Google's habits about a target", () => {
  const behaviors = [behavior('Drink water', []), behavior('Protein shake', [])];
  const match = (habit: string) => matchHabits({ habits: [habit], avoid: [] }, behaviors, [food(150)]);

  it.each([
    'hit protein target',
    'Hit daily protein goal',
    'Eat enough protein',
    'eat 150g of protein',
    'Meet your protein intake',
  ])('%s → Protein', habit => expect(match(habit)).toEqual({ voters: [voter], suggested: [] }));

  it('finds Calories by either spelling', () => {
    expect(match('Hit calorie target').voters).toEqual([makeTargetVoter('food', 'calories')]);
  });

  it('leaves limits and plain behaviors alone', () => {
    expect(match('Stay under calorie target').voters).toEqual([]);
    expect(match('Drink enough water').voters).toEqual([{ behaviorId: 'Drink water', mode: 'log' }]);
    expect(match('Drink a protein shake').voters).toEqual([{ behaviorId: 'Protein shake', mode: 'log' }]);
    expect(matchHabits({ habits: ['hit protein target'], avoid: [] }, behaviors, [food()]).voters).toEqual([]);
  });
});

it('matches a habit to a category of that name when no behavior has it', () => {
  const gym = { id: 'gym', name: 'Workout', emoji: '🏋️' };
  const find = (habit: string, behaviors: BehaviorEntry[]) =>
    matchHabits({ habits: [habit], avoid: [] }, behaviors, [gym]).voters;
  const squat = behavior('Squat', [], 'gym');
  expect(find('Exercise daily', [squat])).toEqual([{ behaviorId: 'category:gym', categoryId: 'gym', mode: 'log' }]);
  expect(find('Exercise daily', [squat, behavior('Workout', [])])).toEqual([{ behaviorId: 'Workout', mode: 'log' }]);
  expect(find('Exercise daily', [])).toEqual([]);
});
