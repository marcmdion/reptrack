/** One line comparing the last session to today's load, so the two can't disagree. */

import { getLocalDateId } from './utils.js';

function isBodyWeight(weight) {
  return String(weight ?? '').trim().toUpperCase() === 'BW';
}

function dayOf(set) {
  if (set?.dateId) return set.dateId;
  const stamp = set?.timestamp;
  if (!stamp) return null;
  const date = typeof stamp.toDate === 'function' ? stamp.toDate() : stamp;
  return date instanceof Date ? getLocalDateId(date) : null;
}

export function formatProgressLoad(weight, each = false) {
  if (isBodyWeight(weight)) return 'BW';
  const n = Number(weight);
  if (!Number.isFinite(n)) return String(weight ?? '');
  const num = Number.isInteger(n) ? String(n) : n.toFixed(1);
  return `${num}kg${each ? ' ea' : ''}`;
}

/** ↑ heavier than last, ↓ lighter, = same load. Bodyweight counts as 0 added load. */
export function loadArrow(lastWeight, todayWeight) {
  if (isBodyWeight(lastWeight) && isBodyWeight(todayWeight)) return '=';
  const last = isBodyWeight(lastWeight) ? 0 : Number(lastWeight);
  const today = isBodyWeight(todayWeight) ? 0 : Number(todayWeight);
  if (!Number.isFinite(last) || !Number.isFinite(today)) return '=';
  if (today > last + 1e-9) return '↑';
  if (today < last - 1e-9) return '↓';
  return '=';
}

/**
 * @param {{ weight?: unknown, weights?: unknown[], reps?: number[] } | null} last
 * @param {unknown} todayWeight
 * Mixed loads compare against the lightest set, which is what progression uses.
 */
export function progressLine(last, todayWeight, { each = false } = {}) {
  if (!last?.reps?.length) return '';
  const weights = last.weights?.length ? last.weights : [last.weight];
  const numeric = (weight) => (isBodyWeight(weight) ? 0 : Number(weight));
  const mixedBw = weights.some(isBodyWeight) && weights.some((w) => !isBodyWeight(w));
  const allBw = weights.every(isBodyWeight) && isBodyWeight(todayWeight);
  const uniform = weights.every((w) => w === weights[0] || Number(w) === Number(weights[0]));
  const lastLoad = allBw || (!mixedBw && (weights.every(isBodyWeight) || uniform))
    ? formatProgressLoad(weights[0], each)
    : `${weights.map((w) => {
      if (isBodyWeight(w)) return 'BW';
      const n = Number(w);
      return Number.isInteger(n) ? String(n) : n.toFixed(1);
    }).join('/')}kg${each ? ' ea' : ''}`;
  const baseline = allBw ? 'BW' : Math.min(...weights.map(numeric));
  const today = isBodyWeight(todayWeight) ? 'BW' : todayWeight;
  const arrow = loadArrow(allBw ? 'BW' : baseline, today);
  return `Last ${lastLoad} · ${last.reps.join('/')} → Today ${formatProgressLoad(today, each)} ${arrow}`;
}

/** Epley estimate. Null for bodyweight, a non-numeric load, or a set with no reps. */
export function estimated1rm(weight, reps) {
  if (isBodyWeight(weight)) return null;
  const w = Number(weight);
  const r = Number(reps);
  if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(r) || r < 1) return null;
  return w * (1 + r / 30);
}

/**
 * True when this set beats the best load or the best estimated 1RM in priorSets.
 * The first log of an exercise is not a PR. Bodyweight and cardio never are.
 */
export function isPersonalRecord(set, priorSets) {
  if (!set || set.cardio || isBodyWeight(set.weight)) return false;
  const weight = Number(set.weight);
  const estimate = estimated1rm(set.weight, set.reps);
  if (!Number.isFinite(weight) || weight <= 0 || estimate == null) return false;
  const priors = (priorSets || []).filter((p) => {
    if (!p || p === set || p.cardio || isBodyWeight(p.weight)) return false;
    const w = Number(p.weight);
    return Number.isFinite(w) && w > 0 && estimated1rm(p.weight, p.reps) != null;
  });
  if (!priors.length) return false;
  const setDay = dayOf(set);
  if (setDay) {
    const dated = priors.filter((p) => dayOf(p));
    // First calendar day of an exercise: later sets that day are not PRs.
    if (dated.length && dated.every((p) => dayOf(p) === setDay)) return false;
  }
  const bestLoad = Math.max(...priors.map((p) => Number(p.weight)));
  const bestEstimate = Math.max(...priors.map((p) => estimated1rm(p.weight, p.reps)));
  return weight > bestLoad || estimate > bestEstimate;
}
