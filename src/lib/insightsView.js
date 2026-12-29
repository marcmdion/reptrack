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

export function insightsSummary({ sessionCount, lastBodyWeight, recentCount }) {
  const sessions = sessionCount === 1 ? '1 session this week' : `${sessionCount} sessions this week`;
  const recent =
    recentCount == null
      ? ''
      : recentCount === 1
        ? ' · 1 in 4 weeks'
        : ` · ${recentCount} in 4 weeks`;
  const weight = lastBodyWeight == null || lastBodyWeight === '' ? '' : ` · ${lastBodyWeight}kg`;
  return `${sessions}${recent}${weight}`;
}

/** Unique local training days in the last `weeks` Monday-start weeks, including this week. */
export function sessionsInLastWeeks(workouts, todayId, weeks = 4) {
  const thisMonday = mondayOf(todayId);
  const startDate = new Date(`${thisMonday}T12:00:00`);
  startDate.setDate(startDate.getDate() - (weeks - 1) * 7);
  const start = getLocalDateId(startDate);
  const days = new Set();
  for (const workout of workouts || []) {
    if (!workout?.timestamp) continue;
    const date = typeof workout.timestamp.toDate === 'function' ? workout.timestamp.toDate() : workout.timestamp;
    const id = getLocalDateId(date);
    if (id >= start && id <= todayId) days.add(id);
  }
  return days.size;
}

/** Newest body-weight row, regardless of cache order. */
export function latestBodyWeight(entries) {
  let best = null;
  let bestMs = -Infinity;
  for (const entry of entries || []) {
    const stamp = entry?.timestamp;
    const date = stamp && typeof stamp.toDate === 'function' ? stamp.toDate() : stamp;
    const ms = date instanceof Date ? date.getTime() : Number(date);
    if (!Number.isFinite(ms) || ms < bestMs) continue;
    best = entry;
    bestMs = ms;
  }
  return best;
}

function historyDateText(item) {
  if (!item?.timestamp) return '';
  const date = typeof item.timestamp.toDate === 'function' ? item.timestamp.toDate() : item.timestamp;
  const dateId = getLocalDateId(date);
  const shown = date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const monthDay = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${dateId} ${shown} ${monthDay}`.toLowerCase();
}

/** History rows whose exercise, session, body-weight label, or shown date contains the query. */
export function historyMatches(items, query, context = {}) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return items || [];
  return (items || []).filter((item) => {
    const date = item?.timestamp
      ? getLocalDateId(typeof item.timestamp.toDate === 'function' ? item.timestamp.toDate() : item.timestamp)
      : '';
    const name = item?.type === 'bodyweight' ? 'body weight' : String(item?.exercise || '');
    const session = String(context.sessionName?.(date) || '');
    const program = String(context.programLabel?.(item) || '');
    const load = item?.weight == null || item.weight === '' ? '' : `${item.weight}kg`;
    return (
      name.toLowerCase().includes(q) ||
      date.includes(q) ||
      historyDateText(item).includes(q) ||
      session.toLowerCase().includes(q) ||
      program.toLowerCase().includes(q) ||
      load.toLowerCase().includes(q) ||
      String(item?.weight ?? '').includes(q)
    );
  });
}
