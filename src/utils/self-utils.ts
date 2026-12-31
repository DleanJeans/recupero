import type { Person } from '../types/person';

/** The "You" node's face until you add a photo. */
const NO_PHOTO_EMOJI = '🙂';
/** The emoji every new profile starts with, which doesn't count as a picked photo. */
const DEFAULT_EMOJI = '🧑';

/** Your own icon: the photo or emoji on your profile, or a plain face before you pick one. */
export function getSelfEmoji(self: Person | undefined): string {
  return self?.emoji && self.emoji !== DEFAULT_EMOJI ? self.emoji : NO_PHOTO_EMOJI;
}
