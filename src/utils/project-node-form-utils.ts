import type { NodeCondition, NodeConditionKind } from '../types/project';

/** Editable fields of the node form, flat so switching kinds keeps what was typed. */
export interface NodeConditionDraft {
  kind: NodeConditionKind;
  behaviorId?: string;
  wholeGroup: boolean;
  /** Rank target as a level (2 = D). */
  level: number;
  /** Count, hours, amount or days, as typed. */
  amount: string;
  categoryId?: string;
  fieldKey?: string;
  /** Daily goal override for goal days, as typed. Empty = the field's goal. */
  goal: string;
  inARow: boolean;
  taskId?: string;
  checklistId?: string;
}

export const DEFAULT_CONDITION_DRAFT: NodeConditionDraft = {
  kind: 'logs',
  wholeGroup: false,
  level: 2,
  amount: '',
  goal: '',
  inARow: false,
};

export function draftFromCondition(condition: NodeCondition): NodeConditionDraft {
  const draft: NodeConditionDraft = { ...DEFAULT_CONDITION_DRAFT, kind: condition.kind };
  if ('target' in condition) {
    draft.behaviorId = condition.target.behaviorId;
    draft.wholeGroup = !!condition.target.wholeGroup;
  }
  switch (condition.kind) {
    case 'rank':
      draft.level = condition.level;
      break;
    case 'logs':
      draft.amount = String(condition.count);
      break;
    case 'duration':
      draft.amount = String(Math.round((condition.minutes / 60) * 100) / 100);
      break;
    case 'metadataTotal':
      draft.categoryId = condition.categoryId;
      draft.fieldKey = condition.fieldKey;
      draft.amount = String(condition.amount);
      break;
    case 'goalDays':
      draft.categoryId = condition.categoryId;
      draft.fieldKey = condition.fieldKey;
      draft.amount = String(condition.days);
      draft.goal = condition.goal != null ? String(condition.goal) : '';
      draft.inARow = !!condition.inARow;
      break;
    case 'task':
      draft.taskId = condition.taskId;
      break;
    case 'checklist':
      draft.checklistId = condition.checklistId;
      draft.amount = String(condition.times);
      break;
  }
  return draft;
}

function parsePositive(text: string): number | undefined {
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** The condition the draft describes, or a short message saying what's missing. */
export function buildCondition(draft: NodeConditionDraft): NodeCondition | { error: string } {
  const amount = parsePositive(draft.amount);
  const target = draft.behaviorId
    ? { behaviorId: draft.behaviorId, ...(draft.wholeGroup ? { wholeGroup: true as const } : {}) }
    : undefined;
  switch (draft.kind) {
    case 'manual':
      return { kind: 'manual' };
    case 'task':
      return draft.taskId ? { kind: 'task', taskId: draft.taskId } : { error: 'Pick a task.' };
    case 'checklist':
      if (!draft.checklistId) return { error: 'Pick a checklist.' };
      if (!amount) return { error: 'Say how many times.' };
      return { kind: 'checklist', checklistId: draft.checklistId, times: Math.round(amount) };
    case 'rank':
      return target ? { kind: 'rank', target, level: draft.level } : { error: 'Pick a behaviour.' };
    case 'logs':
      if (!target) return { error: 'Pick a behaviour.' };
      if (!amount) return { error: 'Say how many logs.' };
      return { kind: 'logs', target, count: Math.round(amount) };
    case 'duration':
      if (!target) return { error: 'Pick a behaviour.' };
      if (!amount) return { error: 'Say how many hours.' };
      return { kind: 'duration', target, minutes: Math.max(1, Math.round(amount * 60)) };
    case 'metadataTotal':
      if (!draft.fieldKey) return { error: 'Pick a field.' };
      if (!amount) return { error: 'Say the total to reach.' };
      return { kind: 'metadataTotal', categoryId: draft.categoryId, fieldKey: draft.fieldKey, amount };
    case 'goalDays': {
      if (!draft.fieldKey || !draft.categoryId) return { error: 'Pick a field.' };
      if (!amount) return { error: 'Say how many days.' };
      const goal = draft.goal.trim() ? parsePositive(draft.goal) : undefined;
      if (draft.goal.trim() && goal == null) return { error: 'The daily goal must be a number.' };
      return {
        kind: 'goalDays',
        categoryId: draft.categoryId,
        fieldKey: draft.fieldKey,
        days: Math.round(amount),
        ...(goal != null ? { goal } : {}),
        ...(draft.inARow ? { inARow: true as const } : {}),
      };
    }
  }
}
