import { getAppLinkPath, getRestorableRoutes, MAX_RESTORED_ABOVE_ROOT } from '../src/utils/last-screen-utils';

describe('getRestorableRoutes', () => {
  it('reopens the screen that was on top', () => {
    expect(getRestorableRoutes([{ name: 'Home' }, { name: 'Cues' }])).toEqual([{ name: 'Home' }, { name: 'Cues' }]);
  });

  it('reopens Behaviors when it was opened over the default screen', () => {
    const saved = [{ name: 'Dashboard' }, { name: 'Home' }];
    expect(getRestorableRoutes(saved)).toEqual(saved);
  });

  // A lone Routines is what was saved while it was the default, so it gives way to the new one
  it('starts as usual with nothing saved, only Routines, or bad data', () => {
    expect(getRestorableRoutes(undefined)).toBeUndefined();
    expect(getRestorableRoutes({})).toBeUndefined();
    expect(getRestorableRoutes([{ name: 'Home' }])).toBeUndefined();
    expect(getRestorableRoutes([null, {}])).toBeUndefined();
  });

  it('leaves out screens that only belong to the moment', () => {
    const saved = [{ name: 'Home' }, { name: 'Social' }, { name: 'SharedPhoto' }, { name: 'AwayReport' }];
    expect(getRestorableRoutes(saved)).toEqual([{ name: 'Home' }, { name: 'Social' }]);
  });

  it('leaves out what the caller turns down', () => {
    const saved = [{ name: 'Home' }, { name: 'RideItOut' }];
    expect(getRestorableRoutes(saved, route => route.name !== 'RideItOut')).toBeUndefined();
  });

  it('keeps the bottom screen and only the last few above it', () => {
    const saved = ['Home', 'Cues', 'Needs', 'Social', 'Mood', 'Timer'].map(name => ({ name }));
    const routes = getRestorableRoutes(saved);
    expect(routes).toHaveLength(MAX_RESTORED_ABOVE_ROOT + 1);
    expect(routes?.map(route => route.name)).toEqual(['Home', 'Social', 'Mood', 'Timer']);
  });

  it('drops params that should act once', () => {
    expect(getRestorableRoutes([{ name: 'InventoryItem', params: { itemId: 'a', restock: true } }])).toEqual([
      { name: 'InventoryItem', params: { itemId: 'a' } },
    ]);
    expect(getRestorableRoutes([{ name: 'BehaviorLog', params: { behaviorId: 'b', logId: 'l' } }])).toEqual([
      { name: 'BehaviorLog', params: { behaviorId: 'b', initialMode: 'details' } },
    ]);
  });

  it('keeps the times of a log that was not saved yet', () => {
    const params = { behaviorId: 'b', initialMode: 'log', timerStartTimestamp: 1, timerEndTimestamp: 2 };
    expect(getRestorableRoutes([{ name: 'BehaviorLog', params }])).toEqual([{ name: 'BehaviorLog', params }]);
  });
});

describe('getAppLinkPath', () => {
  const prefixes = ['exp+recupero://', 'exp+recupero-preview://'];

  it('reads the path of an app link', () => {
    expect(getAppLinkPath('exp+recupero-preview://behavior-log/a', prefixes)).toBe('behavior-log/a');
  });

  it('ignores other URLs and a bare open', () => {
    expect(getAppLinkPath('https://example.com/cues', prefixes)).toBeUndefined();
    expect(getAppLinkPath('exp+recupero://', prefixes)).toBeUndefined();
    expect(getAppLinkPath(null, prefixes)).toBeUndefined();
  });
});
