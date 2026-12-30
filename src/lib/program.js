// Upper/Lower + Cardio program. Pure data + logic (no DOM, no Firebase) so it can be unit tested.

export const PROGRAM_ID = 'ul-cardio-v1';
export const TARGET_REPS = 10;
export const BASE_SETS = 3;
// "Add reps first" lifts climb from TARGET_REPS to TOP_REPS before adding weight
export const TOP_REPS = 12;
export const CYCLE_LENGTH = 12;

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

function roundDumbbell(value) {
  const v = Number(value);
  if (v >= DUMBBELL_HEAVY_START) return Math.round(v * 2) / 2;
  return Math.max(1, Math.round(v));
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

const MAIN = {
  bench: { Muscle: { sets: 3, reps: 10 }, Strength: { sets: 4, reps: 6 }, Power: { sets: 5, reps: 5 } },
  row: { Muscle: { sets: 3, reps: 10 }, Strength: { sets: 4, reps: 6 }, Power: { sets: 4, reps: 6 } },
  pullup: { Muscle: { sets: 3, reps: 8 }, Strength: { sets: 4, reps: 6 }, Power: { sets: 5, reps: 5 } },
  deadlift: { Muscle: { sets: 3, reps: 8 }, Strength: { sets: 4, reps: 5 }, Power: { sets: 5, reps: 3 } },
};

export const programDays = {
  upperA: {
    label: 'Upper A',
    items: [
      lift('Plyo Push-Ups', 0, 'bw', { powerOnly: true, explosive: true, targetReps: 5, note: 'stop while reps are fast' }),
      lift('Bench Press', 35, 'barbell', { blocks: MAIN.bench }),
      lift('Chest-Supported Row', 35, 'machine', { blocks: MAIN.row }),
      lift('Overhead Press', 17.5, 'barbell'),
      lift('Lat Pulldown', 35, 'machine'),
      lift('Dumbbell Curl', 10, 'dumbbell', { each: true, repsFirst: true, superset: 'Tricep Pushdown' }),
      lift('Tricep Pushdown', 15, 'machine', { repsFirst: true, superset: 'Dumbbell Curl' }),
      lift('Hanging Leg Raises', 0, 'bw', { targetReps: 12 }),
      cardio(INCLINE_WALK, 30),
    ],
  },
  lowerA: {
    label: 'Lower A',
    items: [
      lift('Box Jumps', 0, 'bw', { powerOnly: true, explosive: true, targetReps: 5, note: 'stop while reps are fast' }),
      lift('Hack Squat', 50, 'heavy', { blocks: MAIN.bench }),
      lift('Dumbbell Romanian Deadlift', 16, 'dumbbell', { each: true, repsFirst: true }),
      lift('Leg Curl', 25, 'machine'),
      lift('Dumbbell Reverse Lunge', 8, 'dumbbell', { each: true, repsFirst: true, note: 'each leg' }),
      lift('Standing Calf Raise', 40, 'machine', { targetReps: 12 }),
      lift('Plank', 0, 'bw', { timed: true, targetReps: 45 }),
      cardio(INCLINE_WALK, 30),
    ],
  },
  upperB: {
    label: 'Upper B',
    items: [
      lift('Med Ball Slams', 6, 'dumbbell', { powerOnly: true, explosive: true, targetReps: 6, note: 'stop while reps are fast' }),
      lift('Pull-Ups', 0, 'bw', { loadable: true, repsFirst: true, topReps: 10, blocks: MAIN.pullup }),
      lift('Incline Dumbbell Press', 14, 'dumbbell', { each: true, repsFirst: true, blocks: MAIN.row }),
      lift('Seated Cable Row', 30, 'machine'),
      lift('Seated Dumbbell Shoulder Press', 12, 'dumbbell', { each: true, repsFirst: true }),
      lift('Lateral Raise', 6, 'dumbbell', { each: true, repsFirst: true, targetReps: 12, superset: 'Face Pull' }),
      lift('Face Pull', 14, 'machine', { repsFirst: true, targetReps: 12, superset: 'Lateral Raise' }),
      lift('Cable Woodchoppers', 10, 'machine', { targetReps: 12, note: 'each side' }),
      cardio(INCLINE_WALK, 30),
    ],
  },
  lowerB: {
    label: 'Lower B',
    items: [
      lift('Kettlebell Swings', 16, 'dumbbell', { powerOnly: true, explosive: true, targetReps: 10, note: 'stop while reps are fast' }),
      lift('Deadlift', 60, 'barbell', { blocks: MAIN.deadlift }),
      lift('Barbell Hip Thrust', 50, 'barbell'),
      lift('Leg Press', 60, 'heavy'),
      lift('Leg Extension', 30, 'machine'),
      lift('Standing Calf Raise', 40, 'machine', { targetReps: 12 }),
      lift("Farmer's Walk", 16, 'dumbbell', { each: true, timed: true, targetReps: 45 }),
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

export function cycleWeek(week) {
  const n = Math.max(1, Number(week) || 1);
  return ((n - 1) % CYCLE_LENGTH) + 1;
}

export function blockForWeek(week) {
  const cw = cycleWeek(week);
  if (cw === 4 || cw === 8 || cw === 12) {
    const source = cw === 4 ? 'Muscle' : cw === 8 ? 'Strength' : 'Power';
    return { name: 'Deload', deload: true, cycleWeek: cw, source };
  }
  if (cw <= 3) return { name: 'Muscle', deload: false, cycleWeek: cw, source: 'Muscle' };
  if (cw <= 7) return { name: 'Strength', deload: false, cycleWeek: cw, source: 'Strength' };
  return { name: 'Power', deload: false, cycleWeek: cw, source: 'Power' };
}

export function weekBadge(week) {
  const block = blockForWeek(week);
  return `${block.name} · Week ${block.cycleWeek}`;
}

function prescription(item, source) {
  const block = item.blocks?.[source];
  return {
    sets: block?.sets ?? BASE_SETS,
    targetReps: block?.reps ?? item.targetReps ?? TARGET_REPS,
  };
}

export function restSecondsFor(item) {
  if (item?.explosive || item?.timed) return 90;
  const reps = Number(item?.targetReps) || TARGET_REPS;
  if (reps <= 5) return 180;
  if (reps <= 7) return 150;
  return 90;
}

export function getDayPlan(dayKey, week) {
  const day = programDays[dayKey];
  const block = blockForWeek(week);
  if (dayKey === 'cardio') {
    const hard = !block.deload && block.cycleWeek >= 5;
    const items = hard ? [cardio(INTERVALS, 20), cardio(INCLINE_WALK, 25)] : [cardio(INCLINE_WALK, 45)];
    const note = block.deload ? 'Easy cardio' : hard ? 'Intervals: 1 min hard, 2 min easy' : '';
    return { key: dayKey, label: day.label, items, note, block };
  }
  const items = [];
  for (let i = 0; i < day.items.length; i++) {
    const item = day.items[i];
    if (item.cardio) {
      items.push(item);
      continue;
    }
    if (item.powerOnly && (block.source !== 'Power' || block.deload)) continue;
    const plan = prescription(item, block.source);
    const sets = block.deload ? 2 : plan.sets;
    const supersetFirst = !!item.superset && day.items.findIndex((x) => x.name === item.superset) > i;
    const repsFirst = !!item.repsFirst && plan.targetReps >= 8 && plan.targetReps <= 10;
    items.push({
      ...item,
      sets,
      targetReps: plan.targetReps,
      repsFirst,
      deload: block.deload,
      restSeconds: restSecondsFor({ ...item, targetReps: plan.targetReps }),
      supersetFirst,
    });
  }
  return { key: dayKey, label: day.label, items, note: '', block };
}

// Round down to the nearest available weight so a deload always goes lower.
function roundDownTo(value, step) {
  if (!step) return value;
  return Math.floor(value / step + 1e-9) * step;
}

function roundNearest(item, value) {
  if (item.equip === 'dumbbell') return roundDumbbell(value);
  const step = EQUIP[item.equip]?.step || 0;
  if (!step) return value;
  return Math.round(value / step + 1e-9) * step;
}

function scaleBump(targetReps) {
  if (targetReps === 6) return 0.1;
  if (targetReps === 5) return 0.15;
  if (targetReps === 3) return 0.2;
  return 0;
}

function isDeloadSession(session) {
  return !!session?.deload || session?.targetSets === 2;
}

function workingSessions(sessions) {
  return (sessions || []).filter((session) => !isDeloadSession(session));
}

function inCurrentRange(session, item, targetReps) {
  const reps = session.targetReps || TARGET_REPS;
  if (item.repsFirst && targetReps >= 10) return reps >= 10 && reps <= 12;
  if (item.repsFirst && targetReps >= 8) return reps >= 8 && reps <= 10;
  return reps === targetReps;
}

function cutWeight(item, weight) {
  const lastWeight = Number(weight);
  const step = EQUIP[item.equip]?.step || 0;
  return item.equip === 'dumbbell' ? roundDownDumbbell(lastWeight * 0.9) : roundDownTo(lastWeight * 0.9, step);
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
        deload: false,
      };
    }
    if (w.deload || w.targetSets === 2) byDay[dateId].deload = true;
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

function progressAtRange(item, sessions, targetReps) {
  const last = sessions[0];
  const lastWeight = last.weight === 'BW' ? 'BW' : Number(last.weight);
  const lastReps = item.repsFirst ? last.targetReps || targetReps : targetReps;
  const top = item.topReps || TOP_REPS;

  if (sessionSucceeded(last)) {
    if (lastWeight === 'BW') {
      if (item.repsFirst && lastReps < top) return { weight: 'BW', reps: lastReps + 1, reason: 'reps' };
      return { weight: 'BW', reps: item.repsFirst ? lastReps : targetReps, reason: 'same' };
    }
    if (item.repsFirst && lastReps < top) return { weight: lastWeight, reps: lastReps + 1, reason: 'reps' };
    return { weight: bumpWeight(item, lastWeight, 1), reps: targetReps, reason: 'up' };
  }

  const lastThree = sessions.slice(0, 3);
  const stuck =
    lastThree.length === 3 &&
    lastThree.every(
      (s) => s.weight === last.weight && (s.targetReps || TARGET_REPS) === last.targetReps && !sessionSucceeded(s),
    );
  if (stuck && lastWeight !== 'BW') {
    return { weight: cutWeight(item, lastWeight), reps: targetReps, reason: 'deload' };
  }

  return { weight: lastWeight, reps: lastReps, reason: 'same' };
}

// Returns { weight, reps, reason } where reason is one of: start, up, reps, same, deload, week-deload, scale, bw
export function nextTarget(item, sessions) {
  const targetReps = item.targetReps || TARGET_REPS;
  const working = workingSessions(sessions);
  const bwOnly = item.equip === 'bw' && !item.loadable;

  if (bwOnly) return { weight: 'BW', reps: targetReps, reason: 'bw' };

  if (item.deload) {
    const last = working[0];
    if (!last || last.weight === 'BW') {
      return { weight: item.loadable || item.equip === 'bw' ? 'BW' : item.start, reps: targetReps, reason: 'week-deload' };
    }
    return { weight: cutWeight(item, last.weight), reps: targetReps, reason: 'week-deload' };
  }

  const sameRange = working.filter((session) => inCurrentRange(session, item, targetReps));
  if (sameRange.length) return progressAtRange(item, sameRange, targetReps);

  if (!working.length) {
    if (item.loadable) return { weight: 'BW', reps: targetReps, reason: 'bw' };
    return { weight: item.start, reps: targetReps, reason: 'start' };
  }

  const last = working[0];
  const lastReps = last.targetReps || TARGET_REPS;
  if (targetReps < lastReps && scaleBump(targetReps) && last.weight !== 'BW') {
    return {
      weight: roundNearest(item, Number(last.weight) * (1 + scaleBump(targetReps))),
      reps: targetReps,
      reason: 'scale',
    };
  }

  const prior = working.find((session) => (session.targetReps || TARGET_REPS) >= targetReps) || last;
  return progressAtRange(item, [prior], targetReps);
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
  if (item.loadable) {
    const w = currentWeight === 'BW' ? 0 : Number(currentWeight) || 0;
    return w + direction * 0.5;
  }
  return bumpWeight(item, currentWeight, direction);
}

/** Smallest load change for this equipment at this weight. Dumbbells are 1kg under 10kg. */
export function loadIncrement(equip, weight) {
  if (equip === 'dumbbell') return Number(weight) >= DUMBBELL_HEAVY_START ? DUMBBELL_HEAVY_STEP : 1;
  if (equip === 'heavy') return EQUIP.heavy.step;
  return EQUIP[equip]?.step || EQUIP.heavy.step;
}
