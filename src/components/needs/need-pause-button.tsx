import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { useNeedsStore } from '../../store/needs-store';
import type { NeedId } from '../../types/need';
import { Colors } from '../../utils/colors';
import { getActiveNeedPause } from '../../utils/need-pause-utils';
import { NEED_INFO } from '../../utils/need-utils';
import { Button } from '../button';
import { NeedPauseSheet } from './need-pause-sheet';

/** Top bar button that opens the Pause sheet. Hidden while the need is paused (its banner has Resume). */
export function NeedPauseButton({ needId, level }: { needId: NeedId; level?: number }) {
  const config = useNeedsStore(state => state.needs[needId]);
  const [open, setOpen] = useState(false);
  if (!config || getActiveNeedPause(config, Date.now())) return null;
  return (
    <>
      <Button
        variant="icon"
        onPress={() => setOpen(true)}
        accessibilityLabel={`Pause ${NEED_INFO[needId].label}`}
      >
        <Ionicons
          name="pause-circle-outline"
          size={24}
          color={Colors.text.secondary}
        />
      </Button>
      {open ? (
        <NeedPauseSheet
          needId={needId}
          level={level}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
