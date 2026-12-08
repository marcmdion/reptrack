// Upper/Lower + Cardio program. Pure data + logic (no DOM, no Firebase) so it can be unit tested.

export const PROGRAM_ID = 'ul-cardio-v1';
export const TARGET_REPS = 10;
export const BASE_SETS = 3;
export const EXTRA_SET_AFTER_WEEK = 8;
// "Add reps first" lifts climb from TARGET_REPS to TOP_REPS before adding weight
export const TOP_REPS = 12;

// step = smallest weight jump available (used for rounding a deload)
const EQUIP = {
  barbell: { inc: 0.5, step: 0.5 },
  machine: { inc: 0.5, step: 0.5 },
  dumbbell: { inc: 0.5, step: 0.5 },
  heavy: { inc: 5, step: 2.5 },
  bw: { inc: 0, step: 0 },
};

const DUMBBELL_HEAVY_START = 10;
const DUMBBELL_HEAVY_STEP = 0.5;

/** Valid per-hand dumbbell: 1–9 kg in 1 kg steps; from 10 kg upward in 0.5 kg steps. */
export function roundDownDumbbell(value) {
  const v = Number(value);
  if (v >= DUMBBELL_HEAVY_START) {
    const n = Math.floor((v - DUMBBELL_HEAVY_START) / DUMBBELL_HEAVY_STEP + 1e-9);
    return DUMBBELL_HEAVY_START + n * DUMBBELL_HEAVY_STEP;
  }
  return Math.max(1, Math.floor(v + 1e-9));
}

export function stepDumbbellWeight(weight, direction) {
  const w = Number(weight);
  if (direction > 0) {
    if (w < DUMBBELL_HEAVY_START - 1) return w + 1;
    if (w < DUMBBELL_HEAVY_START) return DUMBBELL_HEAVY_START;
    return w + DUMBBELL_HEAVY_STEP;
  }
  if (w <= DUMBBELL_HEAVY_START) return Math.max(0, w - 1);
  return w - DUMBBELL_HEAVY_STEP;
}

function snapHalfKg(weight) {
  return Math.round(Number(weight) * 2) / 2;
}

function bumpWeight(item, weight, direction = 1) {
  if (item.equip === 'dumbbell') return stepDumbbellWeight(weight, direction);
  const equip = EQUIP[item.equip] || {};
  const delta = direction > 0 ? equip.inc ?? equip.step : equip.step;
  let next = Math.max(0, Number(weight) + direction * (delta || 0));
  if (item.equip === 'machine' || item.equip === 'barbell') next = snapHalfKg(next);
  return next;
}

const lift = (name, start, equip, extra = {}) => ({ name, start, equip, ...extra });
const cardio = (name, minutes) => ({ name, minutes, cardio: true });

export const INCLINE_WALK = 'Incline Walk';
export const INTERVALS = 'Intervals (Bike/Rower)';
export const programCardioExercises = [INCLINE_WALK, INTERVALS];

export const programDays = {
  upperA: {
    label: 'Upper A',
    items: [
      lift('Bench Press', 35, 'barbell'),
      lift('Chest-Supported Row', 35, 'machine'),
      lift('Overhead Press', 17.5, 'barbell'),
      lift('Lat Pulldown', 35, 'machine'),
      lift('Dumbbell Curl', 10, 'dumbbell', { each: true, repsFirst: true, superset: 'Tricep Pushdown' }),
      lift('Tricep Pushdown', 15, 'machine', { repsFirst: true, superset: 'Dumbbell Curl' }),
      cardio(INCLINE_WALK, 30),
    ],
  },
  lowerA: {
    label: 'Lower A',
    items: [
      lift('Hack Squat', 50, 'heavy'),
      lift('Dumbbell Romanian Deadlift', 16, 'dumbbell', { each: true, repsFirst: true }),
      lift('Leg Curl', 25, 'machine'),
      lift('Dumbbell Reverse Lunge', 8, 'dumbbell', { each: true, repsFirst: true, note: 'each leg' }),
      lift('Standing Calf Raise', 40, 'machine'),
      cardio(INCLINE_WALK, 30),
    ],
  },
  upperB: {
    label: 'Upper B',
    items: [
      lift('Incline Dumbbell Press', 14, 'dumbbell', { each: true, repsFirst: true }),
      lift('Seated Cable Row', 30, 'machine'),
      lift('Seated Dumbbell Shoulder Press', 12, 'dumbbell', { each: true, repsFirst: true }),
      lift('Close-Grip Lat Pulldown', 35, 'machine'),
      lift('Lateral Raise', 6, 'dumbbell', { each: true, repsFirst: true, superset: 'Face Pull' }),
      lift('Face Pull', 14, 'machine', { repsFirst: true, superset: 'Lateral Raise' }),
      cardio(INCLINE_WALK, 30),
    ],
  },
  lowerB: {
    label: 'Lower B',
    items: [
      lift('Barbell Hip Thrust', 50, 'barbell'),
      lift('Leg Press', 60, 'heavy'),
      lift('Leg Extension', 30, 'machine'),
      lift('Leg Curl', 25, 'machine'),
      lift('Standing Calf Raise', 40, 'machine'),
      cardio(INCLINE_WALK, 30),
    ],
  },
  cardio: { label: 'Cardio', items: [] }, // depends on week, see getDayPlan
  rest: { label: 'Rest', items: [] },
};

// Index = Date.getDay() (0 = Sunday)
export const weekSchedule = ['rest', 'upperA', 'lowerA', 'cardio', 'upperB', 'lowerB', 'cardio'];

function parseDateId(dateId) {
  const [y, m, d] = dateId.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toDateId(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function dayKeyForDate(dateId) {
  return weekSchedule[parseDateId(dateId).getDay()];
}

// First program day: today if Monday, next Monday if Sunday, otherwise this week's Monday.
export function defaultStartDateId(todayId) {
  const d = parseDateId(todayId);
  const dow = d.getDay();
  d.setDate(d.getDate() + (dow === 0 ? 1 : 1 - dow));
  return toDateId(d);
}

export function weekNumber(startDateId, dateId) {
  const days = Math.round((parseDateId(dateId) - parseDateId(startDateId)) / 86400000);
  return Math.max(1, Math.floor(days / 7) + 1);
}

export function getDayPlan(dayKey, week) {
  const day = programDays[dayKey];
  if (dayKey === 'cardio') {
    const items =
      week >= 4 ? [cardio(INTERVALS, 20), cardio(INCLINE_WALK, 25)] : [cardio(INCLINE_WALK, 45)];
    return { key: dayKey, label: day.label, items, note: week >= 4 ? 'Intervals: 1 min hard, 2 min easy' : '' };
  }
  let liftIndex = 0;
  const items = day.items.map((item, i) => {
    if (item.cardio) return item;
    liftIndex++;
    const sets = week > EXTRA_SET_AFTER_WEEK && liftIndex <= 2 ? BASE_SETS + 1 : BASE_SETS;
    // First exercise of a superset pair: go straight to the partner, no rest
    const supersetFirst = !!item.superset && day.items.findIndex((x) => x.name === item.superset) > i;
    return { ...item, sets, supersetFirst };
  });
  return { key: dayKey, label: day.label, items, note: '' };
}

// Round down to the nearest available weight so a deload always goes lower.
function roundDownTo(value, step) {
  if (!step) return value;
  return Math.floor(value / step + 1e-9) * step;
}

// Program sets for one exercise grouped by day, newest first. Only days before `beforeDateId`.
export function pastSessions(workouts, exercise, beforeDateId, dateIdOf) {
  const byDay = {};
  workouts.forEach((w) => {
    if (w.program !== PROGRAM_ID || w.exercise !== exercise) return;
    const dateId = dateIdOf(w);
    if (!dateId || dateId >= beforeDateId) return;
    if (!byDay[dateId]) {
      byDay[dateId] = {
        dateId,
        weight: w.weight,
        reps: [],
        targetSets: w.targetSets || BASE_SETS,
        targetReps: w.targetReps || TARGET_REPS,
      };
    }
    // Progress from a load reached on every set, even when the set weights differ.
    if (w.weight !== 'BW' && Number.isFinite(Number(w.weight))) {
      const session = byDay[dateId];
      session.weight = session.weight === 'BW' ? w.weight : Math.min(session.weight, w.weight);
    }
    byDay[dateId].reps.push(Number(w.reps) || 0);
  });
  return Object.values(byDay).sort((a, b) => (a.dateId < b.dateId ? 1 : -1));
}

/** Most recent program day before `beforeDateId`, up to `maxSets` sets in order. */
export function lastSessionSets(workouts, exercise, beforeDateId, dateIdOf, maxSets = 3) {
  const sessions = pastSessions(workouts, exercise, beforeDateId, dateIdOf);
  if (!sessions.length) return null;
  const lastDate = sessions[0].dateId;
  const sets = workouts
    .filter((w) => w.program === PROGRAM_ID && w.exercise === exercise && dateIdOf(w) === lastDate)
    .sort((a, b) => (a.setIndex ?? 0) - (b.setIndex ?? 0))
    .slice(0, maxSets);
  if (!sets.length) return null;
  return {
    dateId: lastDate,
    weight: sets[0].weight,
    weights: sets.map((w) => w.weight),
    reps: sets.map((w) => Number(w.reps) || 0),
  };
}

export function sessionSucceeded(session) {
  const target = session.targetReps || TARGET_REPS;
  return session.reps.length >= session.targetSets && session.reps.every((r) => r >= target);
}

// Returns { weight, reps, reason } where reason is one of: start, up, reps, same, deload, bw
export function nextTarget(item, sessions) {
  if (item.equip === 'bw') return { weight: 'BW', reps: TARGET_REPS, reason: 'bw' };
  if (sessions.length === 0) return { weight: item.start, reps: TARGET_REPS, reason: 'start' };

  const last = sessions[0];
  const lastWeight = Number(last.weight);
  const lastReps = item.repsFirst ? last.targetReps || TARGET_REPS : TARGET_REPS;
  const step = EQUIP[item.equip]?.step || 0;

  if (sessionSucceeded(last)) {
    if (item.repsFirst && lastReps < TOP_REPS) return { weight: lastWeight, reps: lastReps + 1, reason: 'reps' };
    return { weight: bumpWeight(item, lastWeight, 1), reps: TARGET_REPS, reason: 'up' };
  }

  const lastThree = sessions.slice(0, 3);
  const stuck =
    lastThree.length === 3 &&
    lastThree.every(
      (s) => Number(s.weight) === lastWeight && (s.targetReps || TARGET_REPS) === last.targetReps && !sessionSucceeded(s),
    );
  if (stuck) {
    const deload =
      item.equip === 'dumbbell' ? roundDownDumbbell(lastWeight * 0.9) : roundDownTo(lastWeight * 0.9, step);
    return { weight: deload, reps: TARGET_REPS, reason: 'deload' };
  }

  return { weight: lastWeight, reps: lastReps, reason: 'same' };
}

export function weightStep(item, currentWeight, direction = 1) {
  if (item.equip === 'dumbbell') {
    const w = Number(currentWeight);
    if (direction < 0) return w <= DUMBBELL_HEAVY_START ? 1 : DUMBBELL_HEAVY_STEP;
    if (w < DUMBBELL_HEAVY_START) return 1;
    return DUMBBELL_HEAVY_STEP;
  }
  return EQUIP[item.equip]?.step || 0;
}

export function stepWeight(item, currentWeight, direction) {
  return bumpWeight(item, currentWeight, direction);
}

/** Smallest load change for this equipment at this weight. Dumbbells are 1kg under 10kg. */
export function loadIncrement(equip, weight) {
  if (equip === 'dumbbell') return Number(weight) >= DUMBBELL_HEAVY_START ? DUMBBELL_HEAVY_STEP : 1;
  if (equip === 'heavy') return EQUIP.heavy.step;
  return EQUIP[equip]?.step || EQUIP.heavy.step;
}
