export const CATEGORY_CHIP_GAP = 7;

interface FitCategoryRowInput {
  /** Category ids in display order. */
  ids: string[];
  /** Measured chip widths by id, plus 'all' and 'more'. */
  widths: Record<string, number>;
  rowWidth: number;
  selectedId: string | null;
  /** True when something only shows once expanded (e.g. the Archived chip), so the more chip is always needed. */
  alwaysShowMore: boolean;
  gap?: number;
}

/**
 * Which category chips fit on the one collapsed row after the All chip, and whether the "+N" more chip shows.
 * The more chip's width is reserved only when something is left over. A selected chip that would not fit takes the
 * last visible slot when it can, so the active filter stays visible. Returns null until every width is measured.
 */
export function fitCategoryRow({
  ids,
  widths,
  rowWidth,
  selectedId,
  alwaysShowMore,
  gap = CATEGORY_CHIP_GAP,
}: FitCategoryRowInput): { visibleIds: string[]; showMore: boolean } | null {
  if (rowWidth <= 0 || widths.all == null || widths.more == null || ids.some(id => widths[id] == null)) return null;

  const fit = (limit: number) => {
    const visible: string[] = [];
    let used = widths.all;
    for (const id of ids) {
      if (used + gap + widths[id] > limit) break;
      visible.push(id);
      used += gap + widths[id];
    }
    if (selectedId && ids.includes(selectedId) && !visible.includes(selectedId) && visible.length > 0) {
      const last = visible[visible.length - 1];
      if (used - widths[last] + widths[selectedId] <= limit) visible.splice(visible.length - 1, 1, selectedId);
    }
    return visible;
  };

  const all = fit(rowWidth);
  if (!alwaysShowMore && all.length === ids.length) return { visibleIds: all, showMore: false };
  return { visibleIds: fit(rowWidth - gap - widths.more), showMore: true };
}
