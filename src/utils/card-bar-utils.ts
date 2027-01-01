/** Space between a Routines card bar and what sits on either side of it. */
const BAR_GAP = 11;
/** "Today" / "Month" beside the target bar. */
const TEXT_LABEL_COLUMN = 40;
const ICON_SIZE = 14;
const ICON_GAP = 2;
const MAX_ICONS = 2;
/** Width of one character of the 10px value text, rounded down so the gap stays close to BAR_GAP. */
const VALUE_CHAR_WIDTH = 5;

interface Params {
  /** Rank letters on the XP bar ("F", "SS"); omit when the card has no XP bar. */
  rank?: string;
  /** "0/25" beside the XP bar. */
  xpText?: string;
  /** "0/1" beside the target bar; omit when the behaviour has no target. */
  targetText?: string;
  identityCount: number;
}

function getPillWidth(rank: string): number {
  if (rank.length <= 1) return 18;
  return rank.length === 2 ? 23 : rank.length * 7 + 10;
}

/** Widths of the columns left and right of a card's bars. Both bars share them so they stay lined up,
 *  and they are only as wide as what this card shows, so the bars get the rest. */
export function getCardBarColumns({ rank, xpText, targetText, identityCount }: Params) {
  const icons = Math.min(identityCount, MAX_ICONS);
  let targetColumn = 0;
  if (targetText != null) {
    targetColumn = icons > 0 ? icons * ICON_SIZE + (icons - 1) * ICON_GAP + BAR_GAP : TEXT_LABEL_COLUMN;
  }
  const rankColumn = rank != null ? getPillWidth(rank) + BAR_GAP : 0;
  const valueLength = Math.max(xpText?.length ?? 0, targetText?.length ?? 0);
  return {
    labelWidth: Math.max(rankColumn, targetColumn),
    valueWidth: valueLength * VALUE_CHAR_WIDTH + BAR_GAP,
  };
}
