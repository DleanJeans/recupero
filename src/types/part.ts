/** What a part does for the person, in IFS words. 'unknown' until they can tell. */
export type PartRole = 'manager' | 'firefighter' | 'exile' | 'unknown';

export type BodySpot = 'head' | 'throat' | 'shoulders' | 'chest' | 'stomach' | 'hands' | 'legs';

/** One part of the person, as they got to know it. Everything but the name can still be unanswered. */
export interface Part {
  id: string;
  name: string;
  icon: string;
  role: PartRole;
  body?: BodySpot;
  sensations: string[];
  /** What the person did when they first noticed it. */
  moment?: string;
  /** What it tries to do for the person. */
  job?: string;
  /** What it is afraid would happen if it stopped. */
  fear?: string;
  /** What the person appreciates about it. */
  like?: string;
  /** How old it thinks the person is. */
  age?: string;
  /** The exile it stands guard over. */
  guardsId?: string;
  /** A behavior it shows up in. */
  behaviorId?: string;
  /** How many times the person sat with it: the brightness of its line on the map. */
  sits: number;
  createdAt: number;
  /** When the person wants to visit it again. */
  visitAt?: number;
  /** When an open question was last asked without an answer, so it isn't suggested again right away. */
  askedAt?: number;
}

export type PartInput = Omit<Part, 'id' | 'createdAt' | 'sits'>;

/** Who showed up on one day: part id to what it felt ('' when that wasn't said). `id` is the date. */
export interface PartDay {
  id: string;
  parts: Record<string, string>;
}

/** How soon to visit a part again, in days. 0 is never. */
export type VisitDays = 0 | 1 | 3 | 7;

/** The answers of a meeting that isn't finished. Own words win over a tapped answer. */
export interface PartDraft {
  id: string;
  /** The part being visited again. Unset when meeting a new one. */
  partId?: string;
  /** Index into MEET_STEPS. */
  step: number;
  moment: string;
  ownMoment: string;
  body?: BodySpot;
  sensations: string[];
  toward: string;
  /** Another part has stepped in front: its page shows in place of the "how do you feel toward it" answers. */
  blocked: boolean;
  job: string;
  ownJob: string;
  fear: string;
  ownFear: string;
  role?: PartRole;
  /** Unset until typed: the suggestion for the moment shows. */
  name?: string;
  icon?: string;
  visitDays: VisitDays;
  updatedAt: number;
}

/** Parts screen views. */
export type PartsView = 'map' | 'body';

/** A question still open on a part's page. */
export type PartQuestion = 'fear' | 'like' | 'age';
