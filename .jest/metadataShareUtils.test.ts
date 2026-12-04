import type { Category } from '../src/types/behavior';
import { applySharedMetadataFields, getSharedFieldTargets } from '../src/utils/metadata-share-utils';

const spending = { key: 'f1', label: 'Spending', unit: '$' };
const cats = (): Category[] => [
  { id: 'food', name: 'Food', emoji: '🍔', metadataFields: [spending] },
  { id: 'fun', name: 'Fun', emoji: '🎮' },
  {
    id: 'gym',
    name: 'Gym',
    emoji: '💪',
    metadataFields: [{ key: 'f1', label: 'Old', calculation: 'amount', dailyGoal: 5 }],
  },
];

describe('metadata share utils', () => {
  it('finds categories holding the same key', () => {
    expect(getSharedFieldTargets(cats(), 'food', [spending])).toEqual({ f1: ['gym'] });
  });

  it('adds a copy, renames existing copies and keeps their own settings', () => {
    const out = applySharedMetadataFields(cats(), 'food', [spending], { f1: ['fun', 'gym'] }, { f1: ['gym'] });
    expect(out[1].metadataFields).toEqual([{ key: 'f1', label: 'Spending', type: undefined, unit: '$' }]);
    expect(out[2].metadataFields?.[0]).toMatchObject({
      label: 'Spending',
      unit: '$',
      calculation: 'amount',
      dailyGoal: 5,
    });
  });

  it('removes a copy that was unticked', () => {
    const out = applySharedMetadataFields(cats(), 'food', [spending], { f1: [] }, { f1: ['gym'] });
    expect(out[2].metadataFields).toBeUndefined();
  });
});
