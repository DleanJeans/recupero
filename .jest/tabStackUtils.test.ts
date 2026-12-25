import { MAX_STACKED_TABS, routesWithTabOnTop } from '../src/utils/tab-stack-utils';

describe('routesWithTabOnTop', () => {
  it('puts the tab on top of the stack', () => {
    const result = routesWithTabOnTop([{ name: 'Home', key: 'h1' }], 'Tasks');
    expect(result.routes.map(r => r.name)).toEqual(['Home', 'Tasks']);
    expect(result.index).toBe(1);
  });

  it('drops the older copy of the same tab', () => {
    const result = routesWithTabOnTop(
      [
        { name: 'Home', key: 'h1' },
        { name: 'Tasks', key: 't1' },
        { name: 'BehaviorLog', key: 'b1', params: { behaviorId: 'x' } },
        { name: 'Cravings', key: 'c1' },
      ],
      'Tasks',
    );
    expect(result.routes.map(r => r.name)).toEqual(['Home', 'BehaviorLog', 'Cravings', 'Tasks']);
    expect(result.index).toBe(3);
  });

  it('keeps the other routes as they were, keys and params included', () => {
    const behavior = { name: 'BehaviorLog', key: 'b1', params: { behaviorId: 'x' } };
    const result = routesWithTabOnTop([{ name: 'Home', key: 'h1' }, behavior], 'Day');
    expect(result.routes[1]).toBe(behavior);
  });

  it('opens a fresh copy without a key, so the navigator gives it a new one', () => {
    const result = routesWithTabOnTop(
      [
        { name: 'Home', key: 'h1' },
        { name: 'Day', key: 'd1' },
      ],
      'Home',
    );
    expect(result.routes.map(r => r.name)).toEqual(['Day', 'Home']);
    expect(result.routes[1]).toEqual({ name: 'Home' });
  });

  it('stays bounded however many times the tabs are tapped', () => {
    let routes: { name: string; key?: string }[] = [{ name: 'Home', key: 'h0' }];
    const tabs = ['Tasks', 'Home', 'Cravings', 'Day', 'Cues'];
    for (let i = 0; i < 50; i++) routes = routesWithTabOnTop(routes, tabs[i % tabs.length]).routes;
    expect(routes.length).toBe(tabs.length);
  });

  it('drops the sidebar screen opened longest ago once too many are stacked (REC-106)', () => {
    const isTab = (name: string) => name !== 'BehaviorLog';
    let routes: { name: string }[] = [{ name: 'Home' }, { name: 'BehaviorLog' }];
    for (const name of ['Cues', 'Needs', 'Social', 'Body', 'Health', 'Tasks']) {
      routes = routesWithTabOnTop(routes, name, isTab).routes;
    }
    expect(routes.map(r => r.name)).toEqual(['BehaviorLog', 'Cues', 'Needs', 'Social', 'Body', 'Health', 'Tasks']);
    expect(routes.filter(r => isTab(r.name))).toHaveLength(MAX_STACKED_TABS);
  });
});
