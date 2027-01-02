import type { Part } from '../types/part';

export const PART_VISIT_ID_PREFIX = 'part-visit-';
export const PART_VISIT_KIND = 'part-visit';

export interface PartVisitPlan {
  identifier: string;
  partId: string;
  at: number;
}

/** The visits still ahead. None while private behaviors are hidden. */
export function getPartVisitPlans(parts: readonly Part[], hidden: boolean, now: number): PartVisitPlan[] {
  if (hidden) return [];
  return parts.flatMap(part =>
    part.role !== 'exile' && part.visitAt != null && part.visitAt > now
      ? [{ identifier: `${PART_VISIT_ID_PREFIX}${part.id}`, partId: part.id, at: part.visitAt }]
      : [],
  );
}

/** The part a tapped notification is about, if it is one of these. */
export function getVisitedPartId(data: unknown): string | undefined {
  const { kind, partId } = (data ?? {}) as { kind?: unknown; partId?: unknown };
  return kind === PART_VISIT_KIND && typeof partId === 'string' ? partId : undefined;
}
