// Counter logic. Pure functions: every function returns a NEW state object
// (or the same object when the action is refused) and never mutates input.
//
// Rules (BUILD_PROMPT §7, requirements "Counters"):
//  - completed is an integer 0..7.
//  - active circuit = completed + 1, or null when completed === 7.
//  - viewed theme is separate from the active circuit.
//  - only completeCircuit(state, n) increments, and only when n === active,
//    viewed === active, not paused and completed < 7.

export const TOTAL = 7;

export function newCounter(kind) {
  return {
    kind,                 // 'tawaf' | 'sai' | 'voluntary'
    status: 'idle',       // 'idle' | 'active' | 'paused' | 'complete'
    completed: 0,
    paused: false,
    viewed: 1,            // theme number being viewed (1..7)
    round: 1,             // voluntary only: which voluntary tawaf this is
    startedAt: null,
    updatedAt: null,
  };
}

export function isValidCounter(c) {
  return !!c && typeof c === 'object'
    && ['tawaf', 'sai', 'voluntary'].includes(c.kind)
    && ['idle', 'active', 'paused', 'complete'].includes(c.status)
    && Number.isInteger(c.completed) && c.completed >= 0 && c.completed <= TOTAL
    && typeof c.paused === 'boolean'
    && Number.isInteger(c.viewed) && c.viewed >= 1 && c.viewed <= TOTAL
    && Number.isInteger(c.round) && c.round >= 1
    && (c.paused ? c.status === 'paused' : c.status !== 'paused')
    && (c.status === 'complete') === (c.completed === TOTAL);
}

export function activeCircuit(c) {
  return c.completed >= TOTAL ? null : c.completed + 1;
}

function touch(c, patch, now) {
  return { ...c, ...patch, updatedAt: now || new Date().toISOString() };
}

// Reason the Complete button is disabled, or null when completion is allowed.
export function completeBlockedReason(c) {
  if (c.completed >= TOTAL) return 'all-done';
  if (c.paused) return 'paused';
  if (c.viewed !== activeCircuit(c)) return 'previewing';
  return null;
}

export function canComplete(c, n) {
  return completeBlockedReason(c) === null && n === activeCircuit(c);
}

export function completeCircuit(c, n, now) {
  if (!canComplete(c, n)) return c;
  const completed = c.completed + 1;
  const done = completed >= TOTAL;
  return touch(c, {
    completed,
    status: done ? 'complete' : 'active',
    viewed: done ? TOTAL : completed + 1,
    startedAt: c.startedAt || now || new Date().toISOString(),
  }, now);
}

export function undoLast(c, now) {
  if (c.completed <= 0) return c;
  const completed = c.completed - 1;
  return touch(c, {
    completed,
    status: c.paused ? 'paused' : 'active',
    viewed: completed + 1,
  }, now);
}

export function pause(c, now) {
  if (c.paused || c.completed >= TOTAL) return c;
  return touch(c, { paused: true, status: 'paused', viewed: activeCircuit(c), startedAt: c.startedAt || now || new Date().toISOString() }, now);
}

export function resume(c, now) {
  if (!c.paused) return c;
  return touch(c, { paused: false, status: 'active', viewed: activeCircuit(c) }, now);
}

export function start(c, now) {
  if (c.status !== 'idle') return c;
  return touch(c, { status: 'active', viewed: activeCircuit(c), startedAt: now || new Date().toISOString() }, now);
}

export function viewTheme(c, n) {
  if (!Number.isInteger(n) || n < 1 || n > TOTAL || n === c.viewed) return c;
  return { ...c, viewed: n }; // viewing never changes completed/status
}

export function returnToActive(c) {
  const a = activeCircuit(c);
  return a ? viewTheme(c, a) : c;
}

// Voluntary only: begin another seven after the previous seven are complete.
export function startNewVoluntary(c, now) {
  if (c.kind !== 'voluntary' || c.completed < TOTAL) return c;
  return touch(newCounter('voluntary'), { round: c.round + 1, status: 'active', startedAt: now || new Date().toISOString() }, now);
}

// An in-progress session: something counted or started but not finished.
export function inProgress(c) {
  return c.status === 'active' || c.status === 'paused';
}
