import { cardioExercises } from './constants.js';
import { getLocalDateId } from './utils.js';

/** Calendar ids for chart points, oldest first. Same month-day in two years stay apart. */
export function chartDateIds(items) {
  const ids = new Set();
  for (const item of items || []) {
    if (!item?.timestamp) continue;
    const date = typeof item.timestamp.toDate === 'function' ? item.timestamp.toDate() : item.timestamp;
    ids.add(getLocalDateId(date));
  }
  return [...ids].sort();
}

export function chartDateLabel(dateId, includeYear = false) {
  const [y, m, d] = dateId.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, includeYear
    ? { month: 'short', day: 'numeric', year: '2-digit' }
    : { month: 'short', day: 'numeric' });
}

export function chartSpansYears(dateIds) {
  if (!dateIds.length) return false;
  return dateIds[0].slice(0, 4) !== dateIds[dateIds.length - 1].slice(0, 4);
}

export function exerciseSelectKey(names) {
  return (names || []).join('\n');
}

export function shouldRebuildExerciseSelect(previousKey, nextKey) {
  return previousKey !== nextKey;
}

/** Overview plots loads only. Cardio minutes and body weight would share the kg axis. */
export function overviewWorkouts(workouts) {
  return (workouts || []).filter((w) => w && !cardioExercises.includes(w.exercise) && w.weight !== 'BW');
}

/** Dates on the Overview chart come from loaded lifts only. */
export function overviewChartItems(workouts, _bodyweight) {
  return overviewWorkouts(workouts);
}
