import { describe, it, expect } from 'vitest';
import {
  PROGRAM_ID,
  dayKeyForDate,
  defaultStartDateId,
  getDayPlan,
  lastSessionSets,
  nextTarget,
  pastSessions,
  roundDownDumbbell,
  stepDumbbellWeight,
  stepWeight,
  weekNumber,
} from './program.js';

const bench = { name: 'Bench Press', start: 35, equip: 'barbell' };
const hack = { name: 'Hack Squat', start: 50, equip: 'heavy' };
const curl = { name: 'Dumbbell Curl', start: 10, equip: 'dumbbell' };
const pulldown = { name: 'Lat Pulldown', start: 35, equip: 'machine' };
const pushdown = { name: 'Tricep Pushdown', start: 15, equip: 'machine', repsFirst: true };
const raise = { name: 'Lateral Raise', start: 6, equip: 'dumbbell', repsFirst: true };
const session = (dateId, weight, reps, targetReps = 10) => ({ dateId, weight, reps, targetSets: 3, targetReps });

describe('schedule', () => {
  it('maps weekdays to program days', () => {
    expect(dayKeyForDate('2026-10-05')).toBe('upperA'); // Monday
    expect(dayKeyForDate('2026-10-07')).toBe('cardio');
    expect(dayKeyForDate('2026-10-09')).toBe('lowerB');
    expect(dayKeyForDate('2026-10-04')).toBe('rest'); // Sunday
  });

  it('picks a Monday start date', () => {
    expect(defaultStartDateId('2026-10-04')).toBe('2026-10-05'); // Sunday -> next Monday
    expect(defaultStartDateId('2026-10-05')).toBe('2026-10-05');
    expect(defaultStartDateId('2026-10-08')).toBe('2026-10-05');
  });

  it('counts weeks from start', () => {
    expect(weekNumber('2026-10-05', '2026-10-05')).toBe(1);
    expect(weekNumber('2026-10-05', '2026-10-11')).toBe(1);
    expect(weekNumber('2026-10-05', '2026-10-12')).toBe(2);
    expect(weekNumber('2026-10-05', '2026-10-01')).toBe(1);
  });
});

describe('getDayPlan', () => {
  it('switches cardio after the first deload, and keeps deload weeks easy', () => {
    expect(getDayPlan('cardio', 3).items.map((i) => i.minutes)).toEqual([45]);
    expect(getDayPlan('cardio', 4).items.map((i) => i.name)).toEqual(['Incline Walk']);
    expect(getDayPlan('cardio', 5).items.map((i) => i.minutes)).toEqual([20, 25]);
  });

  it('uses block sets instead of adding a fourth set after week 8', () => {
    expect(getDayPlan('upperA', 8).items.filter((i) => !i.cardio).every((i) => i.sets === 2)).toBe(true);
    expect(getDayPlan('upperA', 9).items.find((i) => i.name === 'Bench Press').sets).toBe(5);
  });
});

describe('nextTarget', () => {
  it('uses the start weight first time', () => {
    expect(nextTarget(bench, [])).toMatchObject({ weight: 35, reason: 'start' });
  });

  it('adds weight after 3x10', () => {
    expect(nextTarget(bench, [session('d1', 35, [10, 10, 10])])).toMatchObject({ weight: 35.5, reason: 'up' });
    expect(nextTarget(hack, [session('d1', 50, [10, 10, 10])]).weight).toBe(55);
    expect(nextTarget(curl, [session('d1', 10, [10, 10, 10])]).weight).toBe(10.5);
    expect(nextTarget(pulldown, [session('d1', 35, [10, 10, 10])]).weight).toBe(35.5);
  });

  it('keeps weight after a missed set or a skipped set', () => {
    expect(nextTarget(bench, [session('d1', 35, [10, 10, 8])])).toMatchObject({ weight: 35, reason: 'same' });
    expect(nextTarget(bench, [session('d1', 35, [10, 10])]).weight).toBe(35);
  });

  it('deloads 10% after 3 stuck sessions', () => {
    const stuck = [session('d3', 40, [10, 9, 8]), session('d2', 40, [10, 10, 9]), session('d1', 40, [9, 9, 9])];
    expect(nextTarget(bench, stuck)).toMatchObject({ weight: 36, reason: 'deload' });
    const small = { name: 'Lateral Raise', start: 6, equip: 'dumbbell' };
    const stuckSmall = [session('d3', 6, [8]), session('d2', 6, [8]), session('d1', 6, [8])];
    expect(nextTarget(small, stuckSmall).weight).toBe(5);
  });

  it('does not deload if weight changed within the 3 sessions', () => {
    const mixed = [session('d3', 40, [8, 8, 8]), session('d2', 40, [8, 8, 8]), session('d1', 37.5, [9, 9, 9])];
    expect(nextTarget(bench, mixed).reason).toBe('same');
  });
});

describe('add reps first', () => {
  it('adds a rep up to 12, then adds weight and resets to 10', () => {
    expect(nextTarget(raise, [session('d1', 6, [10, 10, 10])])).toMatchObject({ weight: 6, reps: 11, reason: 'reps' });
    expect(nextTarget(raise, [session('d1', 6, [11, 11, 11], 11)])).toMatchObject({ weight: 6, reps: 12 });
    expect(nextTarget(raise, [session('d1', 6, [12, 12, 12], 12)])).toMatchObject({ weight: 7, reps: 10, reason: 'up' });
  });

  it('repeats the same rep target on a miss', () => {
    expect(nextTarget(raise, [session('d1', 6, [11, 11, 10], 11)])).toMatchObject({ weight: 6, reps: 11, reason: 'same' });
  });

  it('is not stuck while reps keep going up', () => {
    const climbing = [session('d3', 6, [12, 12, 11], 12), session('d2', 6, [11, 11, 11], 11), session('d1', 6, [10, 10, 10])];
    expect(nextTarget(raise, climbing).reason).toBe('same');
  });

  it('uses dumbbell reverse lunges on Lower A', () => {
    const lunge = getDayPlan('lowerA', 1).items.find((i) => i.name === 'Dumbbell Reverse Lunge');
    expect(lunge).toMatchObject({ start: 8, equip: 'dumbbell', each: true, repsFirst: true });
    expect(getDayPlan('lowerA', 1).items.some((i) => i.name === 'Walking Lunge')).toBe(false);
    expect(nextTarget(lunge, [session('d1', 8, [10, 10, 10])])).toMatchObject({ weight: 8, reps: 11 });
  });

  it('marks the first exercise of a superset', () => {
    const items = getDayPlan('upperA', 1).items;
    expect(items.find((i) => i.name === 'Dumbbell Curl').supersetFirst).toBe(true);
    expect(items.find((i) => i.name === 'Tricep Pushdown').supersetFirst).toBe(false);
    expect(items.find((i) => i.name === 'Bench Press').supersetFirst).toBe(false);
  });
});

describe('pastSessions', () => {
  it('progresses from the lowest load completed across a mixed-weight workout', () => {
    const workouts = [35, 30, 35].map((weight, setIndex) => ({
      program: PROGRAM_ID, exercise: bench.name, weight, reps: 10, setIndex,
    }));
    const sessions = pastSessions(workouts, bench.name, '2026-10-12', () => '2026-10-05');
    expect(nextTarget(bench, sessions)).toMatchObject({ weight: 30.5, reason: 'up' });
  });

  it('groups program sets by day and ignores today and non-program logs', () => {
    const dateIdOf = (w) => w.d;
    const w = (d, reps, extra = {}) => ({ program: PROGRAM_ID, exercise: 'Bench Press', weight: 35, reps, d, ...extra });
    const workouts = [
      w('2026-10-12', 10),
      w('2026-10-05', 10),
      w('2026-10-05', 9),
      w('2026-10-01', 10, { program: undefined }),
    ];
    const sessions = pastSessions(workouts, 'Bench Press', '2026-10-12', dateIdOf);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]).toMatchObject({ dateId: '2026-10-05', reps: [10, 9] });
  });
});

describe('lastSessionSets', () => {
  it('returns up to three reps from the most recent prior day, ordered by setIndex', () => {
    const dateIdOf = (w) => w.d;
    const workouts = [
      { program: PROGRAM_ID, exercise: 'Bench Press', weight: 37.5, reps: 10, setIndex: 0, d: '2026-10-10' },
      { program: PROGRAM_ID, exercise: 'Bench Press', weight: 37.5, reps: 9, setIndex: 1, d: '2026-10-10' },
      { program: PROGRAM_ID, exercise: 'Bench Press', weight: 37.5, reps: 8, setIndex: 2, d: '2026-10-10' },
      { program: PROGRAM_ID, exercise: 'Bench Press', weight: 35, reps: 10, setIndex: 0, d: '2026-10-03' },
    ];
    expect(lastSessionSets(workouts, 'Bench Press', '2026-10-12', dateIdOf)).toEqual({
      dateId: '2026-10-10',
      weight: 37.5,
      weights: [37.5, 37.5, 37.5],
      reps: [10, 9, 8],
    });
  });
});

describe('barbell weights', () => {
  it('steps by 0.5 kg for progression and deload rounding', () => {
    expect(stepWeight(bench, 35, 1)).toBe(35.5);
    expect(stepWeight(bench, 35.5, -1)).toBe(35);
    const stuck = [session('d3', 40, [9, 9, 9]), session('d2', 40, [9, 9, 9]), session('d1', 40, [9, 9, 9])];
    expect(nextTarget(bench, stuck).weight).toBe(36);
  });
});

describe('machine weights', () => {
  it('steps by 0.5 kg for progression and deload rounding', () => {
    expect(stepWeight(pulldown, 35, 1)).toBe(35.5);
    expect(stepWeight(pulldown, 35.5, -1)).toBe(35);
    const stuck = [session('d3', 40, [9, 9, 9]), session('d2', 40, [9, 9, 9]), session('d1', 40, [9, 9, 9])];
    expect(nextTarget(pulldown, stuck).weight).toBe(36);
  });

  it('adds 0.5 kg after reps-first machine work hits top reps', () => {
    expect(nextTarget(pushdown, [session('d1', 15, [12, 12, 12], 12)])).toMatchObject({ weight: 15.5, reps: 10 });
  });
});

describe('dumbbell weights', () => {
  it('steps by 1 kg below 10 and 0.5 kg from 10 upward', () => {
    expect(stepDumbbellWeight(6, 1)).toBe(7);
    expect(stepDumbbellWeight(9, 1)).toBe(10);
    expect(stepDumbbellWeight(10, 1)).toBe(10.5);
    expect(stepDumbbellWeight(10.5, -1)).toBe(10);
    expect(stepDumbbellWeight(10, -1)).toBe(9);
  });

  it('rounds deloads down to valid plates', () => {
    expect(roundDownDumbbell(5.4)).toBe(5);
    expect(roundDownDumbbell(14.4)).toBe(14);
    expect(roundDownDumbbell(10)).toBe(10);
  });
});
