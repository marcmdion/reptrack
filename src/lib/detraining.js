import { loadIncrement } from './program.js';

/**
 * Days away from a lift, and how much to take off the last working weight.
 * Cuts apply on the first day of each band. Floors are the lightest load
 * we will suggest: the bar, or the equipment minimum.
 */
export const DETRAIN = {
  bands: [
    { minDays: 90, cut: 0.4 },
    { minDays: 56, cut: 0.3 },
    { minDays: 28, cut: 0.2 },
    { minDays: 14, cut: 0.1 },
  ],
  floor: {
    barbell: 20,
    dumbbell: 1,
    machine: 0.5,
    heavy: 2.5,
  },
};

function daysBetween(earlierId, laterId) {
  const utc = (id) => {
    const [y, m, d] = id.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(laterId) - utc(earlierId)) / 86400000);
}

function isBodyWeight(weight) {
  return String(weight ?? '').trim().toUpperCase() === 'BW';
}

function roundToStep(value, step) {
  const unit = Math.round(step * 100);
  if (!unit) return value;
  const cents = Math.round(value * 100);
  return (Math.round(cents / unit) * unit) / 100;
}

function formatLoad(weight, each) {
  const n = Math.round(Number(weight) * 10) / 10;
  return `${n}kg${each ? ' ea' : ''}`;
}

function priorSessions(logs, exercise, beforeDateId) {
  const byDate = new Map();
  for (const log of logs) {
    if (!log || log.exercise !== exercise || log.cardio) continue;
    if (isBodyWeight(log.weight)) continue;
    if (!log.dateId || log.dateId >= beforeDateId) continue;
    const weight = Number(log.weight);
    if (!Number.isFinite(weight) || weight <= 0) continue;
    const prev = byDate.get(log.dateId);
    byDate.set(log.dateId, prev == null ? weight : Math.min(prev, weight));
  }
  return [...byDate.entries()]
    .map(([dateId, weight]) => ({ dateId, weight }))
    .sort((a, b) => (a.dateId < b.dateId ? 1 : -1));
}

/** The latest gap that meets the shortest band, and the weight on the far side of it. */
function layoffBefore(sessions, beforeDateId) {
  const shortest = Math.min(...DETRAIN.bands.map((band) => band.minDays));
  let cursor = beforeDateId;
  for (const session of sessions) {
    const days = daysBetween(session.dateId, cursor);
    if (days >= shortest) return { session, days, from: cursor };
    cursor = session.dateId;
  }
  return null;
}

/**
 * What to show for one lift on the session date.
 * suggest is a lighter pre-fill. ramp means today's weight is still under the pre-break weight.
 * Null when there is nothing to say. Does not read or write logged sets.
 */
export function detrainPlan({
  logs = [],
  exercise,
  beforeDateId,
  todayWeight,
  equip = 'barbell',
  cardio = false,
  canApply = true,
}) {
  if (cardio || equip === 'bw' || isBodyWeight(todayWeight)) return null;
  const layoff = layoffBefore(priorSessions(logs, exercise, beforeDateId), beforeDateId);
  if (!layoff) return null;
  const { session: last, days } = layoff;
  const band = DETRAIN.bands.find((item) => days >= item.minDays);
  const onReturn = layoff.from === beforeDateId;
  const today = Number(todayWeight);

  let suggest = null;
  if (onReturn) {
    const raw = last.weight * (1 - band.cut);
    const step = loadIncrement(equip, raw);
    const floor = DETRAIN.floor[equip] ?? step;
    let reduced = roundToStep(raw, step);
    if (reduced < floor) reduced = floor;
    if (reduced > last.weight) reduced = last.weight;
    const useful = reduced < last.weight - 1e-9;
    if (canApply && useful && Number.isFinite(today) && today > reduced + 1e-9) suggest = reduced;
  }

  const ramp = Number.isFinite(today) && today < last.weight - 1e-9;
  if (suggest == null && !ramp) return null;

  return {
    days,
    weeks: Math.floor(days / 7),
    percent: band.cut,
    lastWeight: last.weight,
    since: last.dateId,
    suggest,
    ramp,
  };
}

export function welcomeLine(plan, { each = false } = {}) {
  const weeks = plan.weeks;
  const pct = Math.round(plan.percent * 100);
  const noun = weeks === 1 ? 'week' : 'weeks';
  return `Welcome back · ${weeks} ${noun} off · suggest ${formatLoad(plan.suggest, each)} (-${pct}%)`;
}

export function rampLine(plan, { each = false } = {}) {
  return `Next time add about 5–10% until you're back to ${formatLoad(plan.lastWeight, each)}.`;
}
