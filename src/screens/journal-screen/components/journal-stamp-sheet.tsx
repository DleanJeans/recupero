import React from 'react';
import type { JournalPlaces } from '../../../journal-editor/messages';
import { JournalLinkSheet, type JournalSheetAction } from './journal-link-sheet';

/** Saved places offered when changing a line's place. */
const MAX_PLACES = 8;

export interface TappedStamp {
  positions: number[];
  label: string;
  /** A place heading, which stands for all the lines under it. */
  heading: boolean;
  /** "Change place" was picked, so the places are listed. */
  choosing?: boolean;
}

interface JournalStampSheetProps {
  stamp: TappedStamp;
  places: JournalPlaces;
  onChoose: () => void;
  onSet: (positions: number[], place: string | null, remove?: boolean) => void;
  onClose: () => void;
}

/** What to do with a tapped time or place: change the place, or take it off. */
export function JournalStampSheet({ stamp, places, onChoose, onSet, onClose }: JournalStampSheetProps) {
  const { positions, label, heading, choosing } = stamp;
  const names = [...new Set([places.here, ...Object.keys(places.icons).slice(0, MAX_PLACES)])].filter(
    (name): name is string => Boolean(name),
  );
  const actions: JournalSheetAction[] = choosing
    ? [
        ...names.map(name => ({ label: name, onPress: () => onSet(positions, name) })),
        { label: 'No place', onPress: () => onSet(positions, null) },
      ]
    : [
        { label: 'Change place', primary: true, onPress: onChoose },
        { label: heading ? 'Remove place' : 'Remove time', onPress: () => onSet(positions, null, !heading) },
      ];

  return (
    <JournalLinkSheet
      title={choosing ? 'Change place' : label}
      hint={heading ? 'The first and last line written here' : 'When you started this line'}
      actions={actions}
      onClose={onClose}
    />
  );
}
