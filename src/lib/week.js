import { getLocalDateId } from './utils.js';

/** Monday–Sunday date ids for the week that contains anchorId. */
export function weekDateIds(anchorId) {
  const [y, m, d] = anchorId.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dow = date.getDay();
  const monday = new Date(date);
  monday.setDate(date.getDate() + (dow === 0 ? -6 : 1 - dow));
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + i);
    return getLocalDateId(dt);
  });
}

/**
 * A training week is complete when every planned session is done.
 * Rest days (Sunday in this program) are not required, so they cannot break it.
 * @param {{ rest?: boolean, done?: boolean }[]} days
 */
export function isTrainingWeekComplete(days) {
  const planned = days.filter((d) => !d.rest);
  return planned.length > 0 && planned.every((d) => d.done);
}

/**
 * Consecutive complete weeks, newest first.
 * A week that still has upcoming planned days does not count and does not break the run,
 * unless a planned day already in the past was missed.
 * @param {{ rest?: boolean, done?: boolean, upcoming?: boolean }[][]} weeksNewestFirst
 */
export function trainingWeekStreak(weeksNewestFirst) {
  let streak = 0;
  for (const week of weeksNewestFirst) {
    if (isTrainingWeekComplete(week)) {
      streak += 1;
      continue;
    }
    const open = week.some((d) => !d.rest && d.upcoming);
    const missed = week.some((d) => !d.rest && !d.upcoming && !d.done);
    if (open && !missed) continue;
    break;
  }
  return streak;
}
