import { getLocalDateId } from './utils.js';

function mondayOf(dateId) {
  const [y, m, d] = dateId.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dow = date.getDay();
  date.setDate(date.getDate() + (dow === 0 ? -6 : 1 - dow));
  return getLocalDateId(date);
}

/** Unique local days with a workout in the Monday–Sunday week that contains todayId. */
export function sessionDaysThisWeek(workouts, todayId) {
  const start = mondayOf(todayId);
  const endDate = new Date(`${start}T12:00:00`);
  endDate.setDate(endDate.getDate() + 6);
  const end = getLocalDateId(endDate);
  const days = new Set();
  for (const workout of workouts || []) {
    if (!workout?.timestamp) continue;
    const date = typeof workout.timestamp.toDate === 'function' ? workout.timestamp.toDate() : workout.timestamp;
    const id = getLocalDateId(date);
    if (id >= start && id <= end) days.add(id);
  }
  return days.size;
}

export function insightsSummary({ sessionCount, lastBodyWeight }) {
  const sessions = sessionCount === 1 ? '1 session this week' : `${sessionCount} sessions this week`;
  if (lastBodyWeight == null || lastBodyWeight === '') return sessions;
  return `${sessions} · ${lastBodyWeight}kg`;
}
