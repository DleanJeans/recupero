/** Cue order for the folded log-form rows: picked ones first, then the ones this behaviour uses most, then the rest. */
export function orderCueRefs(
  refs: string[],
  selected: readonly string[],
  usage: Record<string, number> = {},
): string[] {
  const index = new Map(refs.map((ref, i) => [ref, i]));
  return [...refs].sort((a, b) => {
    const pickedA = selected.includes(a) ? 1 : 0;
    const pickedB = selected.includes(b) ? 1 : 0;
    if (pickedA !== pickedB) return pickedB - pickedA;
    const used = (usage[b] ?? 0) - (usage[a] ?? 0);
    if (used !== 0) return used;
    return (index.get(a) ?? 0) - (index.get(b) ?? 0);
  });
}

/**
 * How many chips (in order) fit on one row, keeping room for a "+N" chip when some are left over
 * (or always, with `alwaysShowMore`). Returns null until every width is measured.
 */
export function fitChipCount({
  ids,
  widths,
  rowWidth,
  moreWidth,
  gap,
  alwaysShowMore = false,
}: {
  ids: string[];
  widths: Record<string, number>;
  rowWidth: number;
  moreWidth: number;
  gap: number;
  alwaysShowMore?: boolean;
}): number | null {
  if (rowWidth <= 0 || ids.some(id => widths[id] == null)) return null;
  const fit = (limit: number) => {
    let used = 0;
    let count = 0;
    for (const id of ids) {
      const next = used + (count > 0 ? gap : 0) + widths[id];
      if (next > limit) break;
      used = next;
      count++;
    }
    return count;
  };
  const all = fit(rowWidth);
  if (!alwaysShowMore && all === ids.length) return all;
  return fit(rowWidth - gap - moreWidth);
}

/** Moves the pinned refs to the front, keeping the existing order within both groups. */
export function stablePinnedFirst(refs: string[], pinned: readonly string[]): string[] {
  return [...refs.filter(ref => pinned.includes(ref)), ...refs.filter(ref => !pinned.includes(ref))];
}
