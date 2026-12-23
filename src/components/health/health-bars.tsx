import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { useHealthBars } from '../../hooks/use-health-bars';
import { useHealthBarsStore } from '../../store/health-bars-store';
import type { RootStackParamList } from '../../types/navigation';
import { HEALTH_BAR_IDS } from '../../utils/health-bar-utils';
import { getHealthLine } from '../../utils/health-text-utils';
import { formatTime } from '../../utils/time-utils';
import { HealthBarRow } from './health-bar-row';

/** The Mind and Body bars; draws nothing while they are off. */
export function HealthBars() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const enabled = useHealthBarsStore(state => state.enabled);
  const paybackFullPct = useHealthBarsStore(state => state.rates.paybackFullPct);
  const snapshot = useHealthBars();
  if (!enabled) return null;
  return (
    <>
      {HEALTH_BAR_IDS.map(bar => {
        const state = snapshot?.health[bar];
        const line = snapshot
          ? getHealthLine(bar, snapshot.health, snapshot.now, ts => formatTime(ts), paybackFullPct)
          : { text: 'Going through your history…', hurting: false };
        // At 0 the rate no longer matters, and there's no room for both.
        const isOut = state != null && state.hp <= 0;
        return (
          <HealthBarRow
            key={bar}
            bar={bar}
            hp={state?.hp}
            lost={state?.lostLastHour}
            line={isOut ? ['Knocked out', line.reasons].filter(Boolean).join(' · ') : line.text}
            hurting={line.hurting}
            onPress={() => navigation.navigate('Health', { bar })}
          />
        );
      })}
    </>
  );
}
