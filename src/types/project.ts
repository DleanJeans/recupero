/** A behaviour a node watches. `wholeGroup` adds up every member of the behaviour's group (e.g. all Omachi flavours). */
export interface NodeBehaviorTarget {
  behaviorId: string;
  wholeGroup?: true;
}

/** What has to happen for an open node to unlock. */
export type NodeCondition =
  /** The behaviour (or the best member of its group) reaches this level. Level 2 = rank D. */
  | { kind: 'rank'; target: NodeBehaviorTarget; level: number }
  | { kind: 'logs'; target: NodeBehaviorTarget; count: number }
  | { kind: 'duration'; target: NodeBehaviorTarget; minutes: number }
  /** Sum of a metadata field (e.g. protein) over every log, optionally only in one category. */
  | { kind: 'metadataTotal'; categoryId?: string; fieldKey: string; amount: number }
  /** Days the field's daily total reached `goal` (the field's daily goal when unset). */
  | { kind: 'goalDays'; categoryId: string; fieldKey: string; days: number; goal?: number; inARow?: true }
  /** Unlocks when the linked task is done. With no task linked it is ticked off by hand, like 'manual'. */
  | { kind: 'task'; taskId?: string }
  | { kind: 'checklist'; checklistId: string; times: number }
  /** Ticked off by hand. */
  | { kind: 'manual' };

export type NodeConditionKind = NodeCondition['kind'];

/** `sinceOpen` counts only progress made after the node opened; `allTime` counts everything. */
export type NodeWindow = 'sinceOpen' | 'allTime';

export interface ProjectNode {
  id: string;
  title: string;
  /** Emoji shown in the node. */
  emoji?: string;
  note?: string;
  /** Nodes that must all be unlocked before this one opens. Empty = a root, open from the start. */
  parentIds: string[];
  condition: NodeCondition;
  /** Undefined = sinceOpen. Ignored by rank, task and manual nodes. */
  window?: NodeWindow;
  createdAt: number;
  /** Set once the node is unlocked. It stays unlocked even if the metric drops later. */
  unlockedAt?: number;
  /** Position on the free canvas, in canvas points. Undefined until the node is placed there. */
  canvas?: { x: number; y: number };
}

/** Which way the tree grows from its roots. */
export type TreeDirection = 'down' | 'up' | 'right' | 'left';

export interface Project {
  id: string;
  name: string;
  emoji: string;
  /** Fill of unlocked nodes and lines. */
  color: string;
  createdAt: number;
  nodes: ProjectNode[];
  /** Undefined = down. */
  direction?: TreeDirection;
  /** Mirrors the tree across its growth axis (left-right for down/up, top-bottom for right/left). */
  flipped?: true;
  /** Undefined = the auto-laid-out tree. */
  mode?: 'tree' | 'canvas';
  /** Set when marked done. A done project is archived and its nodes stop unlocking. */
  doneAt?: number;
}
