// Pure helpers for the Today's Plan screen (src/features/plan.js).
// No DOM, no Firebase, so they can be unit tested.
import { PROGRAM_ID, dayKeyForDate } from './program.js';

/**
 * A weight typed on Log. Keeps values that are not on the equipment step
 * (32 stays 32). Null when the text is not a usable load, so the previous
 * weight can stay.
 */
export function typedWeight(raw, { allowNegative = false } = {}) {
  const text = String(raw ?? '').trim().replace(/kg$/i, '').trim();
  if (!text) return null;
  const n = Number(text);
  if (!Number.isFinite(n) || (n < 0 && !allowNegative)) return null;
  return Math.round(n * 10) / 10;
}

/** "35kg", "12.5kg ea", "-10kg" for assisted pull-ups, or "BW" for bodyweight. */
export function formatKg(weight, each) {
  if (weight === 'BW') return 'BW';
  const n = Number(weight);
  return `${Number.isInteger(n) ? n : n.toFixed(1)}kg${each ? ' ea' : ''}`;
}

/** Next-set field text: BW stays BW, otherwise the kilo number. */
export function weightFieldValue(weight) {
  if (weight === 'BW') return 'BW';
  const n = Number(weight);
  return Number.isFinite(n) ? String(n) : '';
}

/** Store a logged pull-up load as BW when it is bodyweight, otherwise the kilo number. */
export function loggedLoad(weight, item) {
  if (!item?.loadable) return weight;
  if (weight === 'BW' || weight === '' || weight == null) return 'BW';
  const n = Number(weight);
  if (!Number.isFinite(n) || n === 0) return 'BW';
  return n;
}

/** Parse a typed pull-up load: BW, added kilos, or a negative assisted load. */
export function typedPullupLoad(raw) {
  const text = String(raw ?? '').trim();
  if (!text || text.toUpperCase() === 'BW') return 'BW';
  return typedWeight(text, { allowNegative: true });
}

/** Noon on the given day, like manual logs; the seconds offset keeps sets in order. */
export function logDate(dateId, offset) {
  const [y, m, d] = dateId.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, offset);
}

/**
 * Which program day to show for a date: the day the user picked, else a
 * program day already logged on that date, else the weekday's default.
 */
export function resolveDayKey(dateId, override, workouts, dateIdOf) {
  if (override?.dateId === dateId) return override.dayKey;
  const logged = workouts.find((w) => w.program === PROGRAM_ID && dateIdOf(w) === dateId);
  if (logged?.programDay) return logged.programDay;
  return dayKeyForDate(dateId);
}

/**
 * Today's target for a lift. `computed` is the program's suggestion, `docs` are
 * today's logged sets (in set order) and `override` is a weight picked with the
 * steppers or typed in. Once a set is logged, its planned weight and reps win over the
 * suggestion, so the target doesn't move mid-session.
 */
export function mergeTarget(computed, docs, override) {
  const lastSet = docs.at(-1);
  const recordedPlan = docs.findLast((set) => set.plannedWeight != null);
  const savedWeight = recordedPlan?.plannedWeight ?? lastSet?.weight ?? computed.weight;
  const weight = override ?? savedWeight;
  return { ...computed, weight, savedWeight, reps: lastSet?.targetReps ?? computed.reps };
}

/** How a set circle looks: not logged, hit the target, beat it, or fell short. */
export function setCircleKind(reps, targetReps) {
  if (reps == null) return 'empty';
  if (reps === targetReps) return 'hit';
  return reps > targetReps ? 'over' : 'under';
}

/** Progress text above the list, e.g. "3 / 12 done" or "Session complete". */
export function progressSummary(done, total) {
  const finished = total > 0 && done >= total;
  return { finished, text: finished ? 'Session complete' : `${done} / ${total} done` };
}

/** Short label for the day picker, e.g. "Upper A" -> "Up A". */
export function shortDayLabel(label) {
  return label.replace('Upper ', 'Up ').replace('Lower ', 'Lo ');
}

/** Grid position for a weekday (0 = Sunday) so Monday shows first. */
export function mondayFirstOrder(dow) {
  return (dow + 6) % 7;
}

/**
 * Undo is allowed before the snapshot arrives, and while the set still
 * matches what was logged. An edit in between keeps the edited set.
 */
export function canUndoLoggedSet(logged, expected) {
  if (!logged) return true;
  return logged.weight === expected.weight && logged.reps === expected.reps;
}

export function setLogKey(dateId, exercise, setIndex) {
  return `${dateId}|${exercise}|${setIndex}`;
}

/** True when this set is already on screen or still waiting for the snapshot. */
export function alreadyLoggedSet(claimed, docs, dateId, exercise, setIndex) {
  if (claimed?.has(setLogKey(dateId, exercise, setIndex))) return true;
  return (docs || []).some((doc) => doc.setIndex === setIndex);
}

/** Keep optimistic local sets until the snapshot returns the same day, lift and set. */
export function mergePendingWorkouts(snapshot, pending, dateIdOf) {
  const extras = [];
  for (const local of pending || []) {
    if (!local?.pending) continue;
    const dateId = dateIdOf(local);
    const match = (snapshot || []).some(
      (w) => dateIdOf(w) === dateId && w.exercise === local.exercise && w.setIndex === local.setIndex,
    );
    if (!match) extras.push(local);
  }
  return [...extras, ...(snapshot || [])];
}

export function logsLabel(count) {
  return count === 1 ? '1 log' : `${count} logs`;
}

/** A second tap right after logging should not open the editor. */
export function ignoreRepeatTap(loggedAt, now = Date.now(), windowMs = 700) {
  return loggedAt != null && now - loggedAt < windowMs;
}

/** Rest after a set, except the first half of a superset and the last set of the workout. */
export function shouldStartRest({ supersetFirst, sessionFinished }) {
  return !supersetFirst && !sessionFinished;
}

/** Latest extra-exercise log, used to fill or repeat that lift in one tap. */
export function lastExtraLog(workouts, exercise) {
  const row = (workouts || []).find((workout) => workout.exercise === exercise);
  if (!row) return null;
  return { weight: row.weight, reps: row.reps, setCount: row.setCount || 1 };
}

/** Loads and reps for a finished lift, e.g. "70kg × 10 · 10 · 9". */
export function loggedSetLine(sets, each) {
  const rows = sets || [];
  if (!rows.length) return '';
  const fmt = (weight) => (weight === 'BW' ? 'BW' : `${weight}kg${each ? ' ea' : ''}`);
  const weights = [...new Set(rows.map((set) => set.weight))];
  if (weights.length === 1) return `${fmt(weights[0])} × ${rows.map((set) => set.reps).join(' · ')}`;
  return rows.map((set) => `${fmt(set.weight)}×${set.reps}`).join(', ');
}
