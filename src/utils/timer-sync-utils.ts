import type { TimerSession } from '../store/timer-store';

/**
 * The Timer store (recupero-timer) syncs too, so a timer started on the phone runs on the web and back.
 * Its state isn't a list of items with ids, so for syncing it's reshaped: every started or paused timer
 * (the one open on the Timer screen and the parked ones) becomes one item of a `sessions` list with its
 * behavior as id, and `current` names the one open on the Timer screen. Each timer then syncs as its own
 * record, so stopping one timer here and starting another on the web keeps both changes.
 */

/**
 * A timer's fields (timer-store.ts TimerSession), in the order its record is written, so the same timer
 * always has the same text. A field added to TimerSession must be added here to sync.
 */
export const TIMER_SESSION_FIELDS = [
  'lockedBehaviorId',
  'initialNotes',
  'startTimestamp',
  'stopTimestamp',
  'pendingLogBehaviorLogCount',
  'pausedAt',
  'appPackage',
  'taskId',
  'subId',
  'limitSec',
] as const satisfies readonly (keyof TimerSession)[];

/** Fails to compile when TimerSession gets a field TIMER_SESSION_FIELDS doesn't list */
const everyFieldSyncs: [Exclude<keyof TimerSession, (typeof TIMER_SESSION_FIELDS)[number]>] extends [never]
  ? true
  : false = true;
void everyFieldSyncs;

export const TIMER_STORE_KEY = 'recupero-timer';

type State = Record<string, unknown>;

/** A timer that has started or is paused (timer-store.ts isTimerSessionActive) */
const isActive = (session: State) => session.startTimestamp != null || session.pausedAt != null;

/** A timer's fields in one fixed order, with its behavior as id first */
function sessionItem(session: State): State {
  const item: State = { id: session.lockedBehaviorId };
  for (const field of TIMER_SESSION_FIELDS) if (session[field] !== undefined) item[field] = session[field];
  return item;
}

/** The Timer store's state as it syncs: `sessions` (one item per timer) and `current` */
export function timerStateToSync(state: State): State {
  const synced: State = { ...state };
  const parked = Array.isArray(state.parked) ? (state.parked as State[]) : [];
  delete synced.parked;
  const sessions: State[] = [];
  if (typeof state.lockedBehaviorId === 'string' && isActive(state)) {
    sessions.push(sessionItem(state));
    for (const field of TIMER_SESSION_FIELDS) delete synced[field];
    synced.current = state.lockedBehaviorId;
  }
  for (const session of parked) if (typeof session?.lockedBehaviorId === 'string') sessions.push(sessionItem(session));
  // One timer per behavior: the first (the one on screen) wins
  const seen = new Set<unknown>();
  synced.sessions = sessions.filter(session => !seen.has(session.id) && seen.add(session.id));
  return synced;
}

/** Back from the synced shape to the Timer store's state */
export function timerStateFromSync(synced: State): State {
  const state: State = { ...synced };
  const sessions = Array.isArray(synced.sessions) ? (synced.sessions as State[]) : [];
  const current = synced.current;
  delete state.sessions;
  delete state.current;
  const toSession = ({ id: _id, ...session }: State) => session;
  const onScreen = current == null ? undefined : sessions.find(session => session.id === current);
  if (onScreen) {
    for (const field of TIMER_SESSION_FIELDS) delete state[field];
    Object.assign(state, toSession(onScreen));
  } else if (current != null) {
    // The timer open here was stopped on another device
    for (const field of TIMER_SESSION_FIELDS) delete state[field];
  }
  state.parked = sessions.filter(session => session !== onScreen).map(toSession);
  return state;
}

/**
 * The Timer screen fields a stored state leaves out. Reading the store back from storage keeps the values
 * in memory for missing fields, so a timer stopped on another device has to be cleared by hand.
 */
export function missingTimerFields(storedState: State): State {
  const cleared: State = {};
  for (const field of TIMER_SESSION_FIELDS) if (storedState[field] === undefined) cleared[field] = undefined;
  return cleared;
}
