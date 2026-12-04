import type { Category, MetadataField } from '../types/behavior';

/** Category ids each field (by key) is shared with, besides its own category. */
export type SharedFieldTargets = Record<string, string[]>;

/** Categories that already hold a field with this key, other than `categoryId`. */
export function getSharedFieldTargets(
  categories: Category[],
  categoryId: string | undefined,
  fields: MetadataField[],
): SharedFieldTargets {
  const targets: SharedFieldTargets = {};
  for (const field of fields) {
    const ids = categories
      .filter(category => category.id !== categoryId && category.metadataFields?.some(f => f.key === field.key))
      .map(category => category.id);
    if (ids.length > 0) targets[field.key] = ids;
  }
  return targets;
}

/** What a copy keeps from the field: how it is named and what it holds. Calculation, formula, goal and list role
 *  stay per category. */
function getSharedPart(field: MetadataField): Pick<MetadataField, 'label' | 'type' | 'unit'> {
  return { label: field.label, type: field.type, unit: field.unit };
}

/**
 * Makes `fields` of one category match its copies in other categories. A field shared with a category is added there
 * as a plain Manual field (same key, so its logs and totals line up) or, if already there, gets the new label, unit
 * and type. A field that was shared before but is now unticked is removed from that category.
 */
export function applySharedMetadataFields(
  categories: Category[],
  sourceId: string,
  fields: MetadataField[],
  targets: SharedFieldTargets,
  previousTargets: SharedFieldTargets,
): Category[] {
  return categories.map(category => {
    if (category.id === sourceId) return category;
    let next = category.metadataFields ?? [];
    let changed = false;

    for (const field of fields) {
      const wanted = (targets[field.key] ?? []).includes(category.id);
      const wasShared = (previousTargets[field.key] ?? []).includes(category.id);
      const index = next.findIndex(f => f.key === field.key);

      if (wanted && index === -1) {
        next = [...next, { key: field.key, ...getSharedPart(field) }];
        changed = true;
      } else if (wanted) {
        const shared = getSharedPart(field);
        const current = next[index];
        const isLink = shared.type != null && shared.type !== 'number';
        if (current.label !== shared.label || current.unit !== shared.unit || current.type !== shared.type) {
          const merged: MetadataField = { ...current, ...shared };
          if (isLink) {
            Object.assign(merged, { calculation: undefined, formula: undefined, unitFromBase: undefined });
          }
          next = next.map((f, i) => (i === index ? merged : f));
          changed = true;
        }
      } else if (!wanted && wasShared && index !== -1) {
        next = next.filter(f => f.key !== field.key);
        changed = true;
      }
    }

    if (!changed) return category;
    return { ...category, metadataFields: next.length > 0 ? next : undefined };
  });
}
