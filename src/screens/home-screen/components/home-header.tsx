import React from 'react';
import { TabHeader } from '../../../components/tab-header';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import { BehaviorSortButton } from './behavior-sort-button';
import { HomeTabs } from './home-tabs';

/** Routines header: the Behaviors / Timeline tabs sit where the title would be, to save a row. */
export function HomeHeader() {
  const homeTab = useScreenUiStore(s => s.homeTab);
  const setHomeTab = useScreenUiStore(s => s.setHomeTab);
  return (
    <TabHeader
      title="Routines"
      titleContent={
        <HomeTabs
          active={homeTab}
          onChange={setHomeTab}
        />
      }
      actions={homeTab === 'behaviors' ? <BehaviorSortButton /> : undefined}
    />
  );
}
