import React from 'react';
import { TabHeader } from '../../../components/tab-header';
import { WakeBonusHeaderChip } from '../../../components/wake-bonus-header-chip';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import { BehaviorSortButton } from './behavior-sort-button';
import { HomeTabs } from './home-tabs';
import { TimelineFlipButton } from './timeline-flip-button';

interface HomeHeaderProps {
  /** Wide windows: the search field, centred in the header. */
  search?: React.ReactNode;
  /** Wide windows: search toggle and Add behavior, shown on the Behaviors tab next to the sort button. */
  actions?: React.ReactNode;
}

/** Routines header: the Behaviors / Timeline tabs sit where the title would be, to save a row. */
export function HomeHeader({ search, actions }: HomeHeaderProps) {
  const homeTab = useScreenUiStore(s => s.homeTab);
  const setHomeTab = useScreenUiStore(s => s.setHomeTab);
  const onBehaviors = homeTab === 'behaviors';
  return (
    <TabHeader
      title="Routines"
      titleContent={
        <HomeTabs
          active={homeTab}
          onChange={setHomeTab}
        />
      }
      center={onBehaviors ? search : undefined}
      idle={<WakeBonusHeaderChip />}
      actions={
        onBehaviors ? (
          <>
            {actions}
            <BehaviorSortButton />
          </>
        ) : (
          <TimelineFlipButton />
        )
      }
    />
  );
}
