import { appsNeedingIcons, filterSyncedApps, mergeSyncedApps, type SyncedApp } from '../src/utils/synced-apps-utils';

const app = (id: string, label: string): SyncedApp => ({
  id,
  label,
  iconUri: `file:///x/app-icons/${id}.png`,
  icon: 'data:',
});

describe('synced apps', () => {
  it('reads icons only for new or renamed apps', () => {
    const known = [app('a', 'Alpha'), app('b', 'Beta')];
    const launchable = [
      { packageName: 'a', label: 'Alpha' },
      { packageName: 'b', label: 'Beta 2' },
      { packageName: 'c', label: 'Gamma' },
    ];
    expect(appsNeedingIcons(launchable, known).map(a => a.packageName)).toEqual(['b', 'c']);
  });

  it('merges, drops uninstalled apps and sorts by name', () => {
    const known = [app('a', 'Zed'), app('gone', 'Gone')];
    const launchable = [
      { packageName: 'a', label: 'Zed' },
      { packageName: 'c', label: 'Alpha' },
    ];
    const next = mergeSyncedApps(launchable, known, [app('c', 'Alpha')]);
    expect(next.map(a => a.id)).toEqual(['c', 'a']);
  });

  it('filters by name or package', () => {
    const apps = [app('com.x.maps', 'Maps'), app('com.y.mail', 'Mail')];
    expect(filterSyncedApps(apps, 'mai').map(a => a.id)).toEqual(['com.y.mail']);
    expect(filterSyncedApps(apps, 'COM.X').map(a => a.id)).toEqual(['com.x.maps']);
    expect(filterSyncedApps(apps, '  ')).toHaveLength(2);
  });
});
