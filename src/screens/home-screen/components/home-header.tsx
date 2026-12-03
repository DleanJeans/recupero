import React from 'react';
import { Button } from '../../../components/button';
import { TabHeader } from '../../../components/tab-header';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import { HomeTabs } from './home-tabs';
import { StatsIcon } from './stats-icon';

interface HomeHeaderProps {
  showXp: boolean;
  onToggleXp: () => void;
}

/** Routines header: the Behaviors / Timeline tabs sit where the title would be, to save a row. */
export function HomeHeader({ showXp, onToggleXp }: HomeHeaderProps) {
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
      actions={
        <Button
          variant="icon"
          onPress={onToggleXp}
          accessibilityLabel={showXp ? 'Hide XP' : 'Show XP'}
        >
          <StatsIcon
            size={22}
            active={showXp}
          />
        </Button>
      }
    />
  );
}
