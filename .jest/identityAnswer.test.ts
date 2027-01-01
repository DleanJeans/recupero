import type { BehaviorEntry } from '../src/types/behavior';
import { ANSWER_READ_SCRIPT, getAnswerPageScript, parseAnswerPage } from '../src/utils/identity-answer-page';
import {
  getIdentityAiModeUrl,
  getIdentityQuestion,
  getIdentitySearchUrl,
  isAnswerComplete,
  matchHabits,
  parseIdentityAnswer,
  splitHabitLength,
} from '../src/utils/identity-answer-utils';

const DESCRIPTION = 'I keep ordering food.\nI want to cook more';
const ANSWER = `Identity: I'm someone who cooks real food
Or: who eats well at home / I'm someone who looks after my body
Emoji: 🍳
Do: cook a meal, buy groceries, pack a lunch
Avoid: ordering food`;
const PARSED = {
  text: 'who cooks real food',
  others: ['who eats well at home', 'who looks after my body'],
  icon: '🍳',
  habits: ['Cook a meal', 'Buy groceries', 'Pack a lunch'],
  avoid: ['Ordering food'],
};
const behavior = (name: string, extra: Partial<BehaviorEntry> = {}): BehaviorEntry => ({
  id: name,
  name,
  type: 'desirable',
  lastTimestamp: null,
  metadata: {},
  logs: [],
  cooldownMinutes: 0,
  ...extra,
});

describe('parseIdentityAnswer', () => {
  it('reads the answer on a page with other text around it', () => {
    const page = `AI Mode\nAll\nImages\nAI Overview\n${ANSWER}\nShow more\nHow to cook: 10 tips\nWikipedia`;
    expect(parseIdentityAnswer(page)).toEqual(PARSED);
  });

  it("doesn't take the question on the page for an answer", () => {
    const question = getIdentityQuestion(DESCRIPTION);
    expect(parseIdentityAnswer(question)).toBeNull();
    expect(parseIdentityAnswer(question.replace(/\n/g, ' '))).toBeNull();
    expect(parseIdentityAnswer(`${question}\nThinking`)).toBeNull();
    expect(parseIdentityAnswer(`${question}\n${ANSWER}\nAsk anything`)).toEqual(PARSED);
    expect(parseIdentityAnswer(`${ANSWER}\n${question}`)).toEqual(PARSED);
  });

  it('reads copied Markdown, lists and one long line', () => {
    const markdown = `**Identity:** I am someone who cooks real food.
**Or:** "who eats well at home" / "who looks after my body"
**Emoji**: 🍳
**Do:**
- Cook a meal
- Buy groceries
- Pack a lunch
**Avoid:** Ordering food.`;
    expect(parseIdentityAnswer(markdown)).toEqual(PARSED);
    expect(parseIdentityAnswer(ANSWER.replace(/\n/g, ' '))).toEqual(PARSED);
  });

  it("leaves out Google's hidden marks around highlighted text", () => {
    const page = ANSWER.replace("Identity: I'm someone who cooks real food", x =>
      x.replace('Identity: ', 'Identity: \nHighlight start\n').concat('\nHighlight end\n'),
    ).replace('ordering food', '\nHighlight start\nordering food\nHighlight end\nShow more');
    expect(parseIdentityAnswer(page)).toEqual(PARSED);
    expect(parseIdentityAnswer('Identity:\nHighlight start\n')).toBeNull();
  });

  it('only offers wordings that read on from "I\'m someone"', () => {
    const page = ANSWER.replace('who eats well at home', 'former lifter rebuilding size');
    expect(parseIdentityAnswer(page)?.others).toEqual(['who looks after my body']);
    const that = ANSWER.replace('who eats well at home', 'that eats well / people can count on');
    expect(parseIdentityAnswer(that)?.others.slice(0, 2)).toEqual(['who eats well', 'who people can count on']);
    const noun = ANSWER.replace("I'm someone who cooks real food", 'Lean comeback lifter');
    expect(parseIdentityAnswer(noun)?.text).toBe('who eats well at home');
  });

  it('knows an answer that is still being written', () => {
    const half = parseIdentityAnswer(ANSWER.split('\nAvoid')[0]);
    expect(half?.text).toBe('who cooks real food');
    expect(half && isAnswerComplete(half)).toBe(false);
    expect(isAnswerComplete(PARSED)).toBe(true);
  });

  it('ignores a page without an answer', () => {
    expect(parseIdentityAnswer('Identity: definition and examples\nDo: a deer')).not.toEqual(PARSED);
    expect(parseIdentityAnswer('')).toBeNull();
    expect(parseIdentityAnswer('Nothing here')).toBeNull();
  });
});

describe('matchHabits', () => {
  it('finds the behaviours and offers the rest', () => {
    const behaviors = [
      behavior('Cook a meal'),
      behavior('Grocery shopping'),
      behavior('Order food', { type: 'undesirable' }),
      behavior('Drink milk'),
    ];
    expect(matchHabits(PARSED, behaviors)).toEqual({
      voters: [
        { behaviorId: 'Cook a meal', mode: 'log' },
        { behaviorId: 'Grocery shopping', mode: 'log' },
        { behaviorId: 'Order food', mode: 'urge' },
      ],
      suggested: [{ name: 'Pack a lunch', type: 'desirable', on: false }],
    });
  });

  it('leaves out archived ones, bad habits to do, and names that share one word', () => {
    const behaviors = [
      behavior('Drink milk'),
      behavior('Walk', { archivedAt: 1 }),
      behavior('Snacking', { type: 'undesirable' }),
    ];
    const { voters, suggested } = matchHabits({ habits: ['Drink water', 'Walk', 'Snack'], avoid: [] }, behaviors);
    expect(voters).toEqual([]);
    expect(suggested.map(({ name }) => name)).toEqual(['Drink water', 'Walk', 'Snack']);
  });
});

describe('a habit with a length', () => {
  it('splits the length off', () => {
    const sleep = { name: 'Sleep', minMinutes: 420 };
    expect(splitHabitLength('Sleep 7+ hours')).toEqual(sleep);
    expect(splitHabitLength('Sleep 7-8 hours')).toEqual(sleep);
    expect(splitHabitLength('Sleep 7 or more hours').name).not.toBe('');
    expect(splitHabitLength('Sleep seven hours')).toEqual(sleep);
    expect(splitHabitLength('Walk 30 min')).toEqual({ name: 'Walk', minMinutes: 30 });
    expect(splitHabitLength('Scroll under 2 hours')).toEqual({ name: 'Scroll under 2 hours' });
    expect(splitHabitLength('Do 3 sets')).toEqual({ name: 'Do 3 sets' });
  });

  it('picks the tracked Sleep and asks for long enough nights', () => {
    const night = { id: 'n', timestamp: 0, endTimestamp: 8 * 3_600_000, source: 'google-health' as const };
    const behaviors = [behavior('Sleep', { logs: [night] }), behavior('Walk', { logs: [{ id: 'w', timestamp: 0 }] })];
    for (const habit of ['Sleep 7+ hours', 'Get at least 7 hours of sleep', 'Sleep 7 or more hours nightly']) {
      expect(matchHabits({ habits: [habit, 'Walk 30 minutes'], avoid: [] }, behaviors)).toEqual({
        voters: [
          { behaviorId: 'Sleep', mode: 'log', minMinutes: 420 },
          { behaviorId: 'Walk', mode: 'log' },
        ],
        suggested: [],
      });
    }
  });
});

describe('asking Google', () => {
  it('sends the description on one line, in search and in AI Mode', () => {
    expect(getIdentityQuestion(DESCRIPTION)).toContain('"I keep ordering food. I want to cook more"');
    expect(new URL(getIdentitySearchUrl(DESCRIPTION)).searchParams.get('q')).toBe(getIdentityQuestion(DESCRIPTION));
    expect(new URL(getIdentityAiModeUrl(DESCRIPTION)).searchParams.get('udm')).toBe('50');
  });

  it('reads only what its own script posts', () => {
    expect(parseAnswerPage('{"place":"search","text":"hi"}')).toEqual({ place: 'search', text: 'hi' });
    expect(parseAnswerPage('{"place":"elsewhere","text":"hi"}')).toBeNull();
    expect(parseAnswerPage('nope')).toBeNull();
  });
});

describe('the script in the page', () => {
  const run = (search: string, text: string, link: { click: () => void } | null = null) => {
    const posts: string[] = [];
    const location = { pathname: '/search', search, href: '' };
    const document = { body: { innerText: text }, querySelector: () => link };
    const window = { ReactNativeWebView: { postMessage: (data: string) => posts.push(data) } };
    new Function('window', 'document', 'location', getAnswerPageScript('https://ai.mode'))(window, document, location);
    return { posts, location, window };
  };
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('taps AI Mode when no AI Overview shows, and opens its address if that did nothing', () => {
    const click = vi.fn();
    const { location } = run('?q=a', 'Results', { click });
    vi.advanceTimersByTime(4000);
    expect(click).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    expect(click).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(location.href).toBe('https://ai.mode');
  });

  it('stays while there is an AI Overview to read, but not forever', () => {
    const click = vi.fn();
    run('?q=a', 'AI Overview\nIdentity', { click });
    vi.advanceTimersByTime(9000);
    expect(click).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('stays on an AI Overview that was read, for the user to confirm', () => {
    const click = vi.fn();
    const { location, window } = run('?q=a', `AI Overview\n${ANSWER}`, { click });
    new Function('window', ANSWER_READ_SCRIPT)(window);
    vi.advanceTimersByTime(60000);
    expect(click).not.toHaveBeenCalled();
    expect(location.href).toBe('');
  });

  it('only reads in AI Mode', () => {
    const { posts, location } = run('?q=a&udm=50', 'Answer');
    vi.advanceTimersByTime(20000);
    expect(location.href).toBe('');
    expect(parseAnswerPage(posts.at(-1) ?? '')).toEqual({ place: 'ai-mode', text: 'Answer' });
  });
});
