import { describe, expect, it } from 'vitest';
import {
  PROGRAM_ID,
  blockForWeek,
  cycleWeek,
  getDayPlan,
  nextTarget,
  pastSessions,
  restSecondsFor,
  weekBadge,
} from './program.js';
import { formatKg, typedWeight } from './planView.js';
import { swapChoices } from './swapView.js';

const bench = { name: 'Bench Press', start: 35, equip: 'barbell' };
const deadlift = { name: 'Deadlift', start: 60, equip: 'barbell' };
const session = (dateId, weight, reps, extra = {}) => ({
  dateId,
  weight,
  reps,
  targetSets: extra.targetSets ?? reps.length,
  targetReps: extra.targetReps ?? 10,
  deload: extra.deload ?? false,
});

describe('12-week cycle', () => {
  it('maps absolute weeks onto Muscle, Deload, Strength, Power and repeats', () => {
    expect(cycleWeek(1)).toBe(1);
    expect(cycleWeek(12)).toBe(12);
    expect(cycleWeek(13)).toBe(1);
    expect(blockForWeek(1)).toMatchObject({ name: 'Muscle', deload: false, cycleWeek: 1 });
    expect(blockForWeek(3)).toMatchObject({ name: 'Muscle', deload: false });
    expect(blockForWeek(4)).toMatchObject({ name: 'Deload', deload: true, cycleWeek: 4 });
    expect(blockForWeek(5)).toMatchObject({ name: 'Strength', deload: false, cycleWeek: 5 });
    expect(blockForWeek(8)).toMatchObject({ name: 'Deload', deload: true });
    expect(blockForWeek(9)).toMatchObject({ name: 'Power', deload: false, cycleWeek: 9 });
    expect(blockForWeek(12)).toMatchObject({ name: 'Deload', deload: true });
    expect(blockForWeek(13)).toMatchObject({ name: 'Muscle', cycleWeek: 1 });
  });

  it('labels the plan badge with block and cycle week', () => {
    expect(weekBadge(1)).toBe('Muscle · Week 1');
    expect(weekBadge(4)).toBe('Deload · Week 4');
    expect(weekBadge(6)).toBe('Strength · Week 6');
    expect(weekBadge(9)).toBe('Power · Week 9');
    expect(weekBadge(13)).toBe('Muscle · Week 1');
  });
});

describe('block day plans', () => {
  it('keeps existing lift names and uses Muscle sets and reps in weeks 1–3', () => {
    const upper = getDayPlan('upperA', 1);
    expect(upper.items.map((i) => i.name)).toEqual([
      'Bench Press',
      'Chest-Supported Row',
      'Overhead Press',
      'Lat Pulldown',
      'Dumbbell Curl',
      'Tricep Pushdown',
      'Hanging Leg Raises',
      'Incline Walk',
    ]);
    expect(upper.items.find((i) => i.name === 'Bench Press')).toMatchObject({ sets: 3, targetReps: 10 });
    expect(upper.items.find((i) => i.name === 'Chest-Supported Row')).toMatchObject({ sets: 3, targetReps: 10 });
    expect(upper.items.some((i) => i.name === 'Plyo Push-Ups')).toBe(false);
  });

  it('uses Strength sets and reps in weeks 5–7', () => {
    const upper = getDayPlan('upperA', 5);
    expect(upper.items.find((i) => i.name === 'Bench Press')).toMatchObject({ sets: 4, targetReps: 6 });
    expect(upper.items.find((i) => i.name === 'Chest-Supported Row')).toMatchObject({ sets: 4, targetReps: 6 });
    expect(upper.items.find((i) => i.name === 'Overhead Press')).toMatchObject({ sets: 3, targetReps: 10 });
    expect(getDayPlan('lowerB', 6).items.find((i) => i.name === 'Deadlift')).toMatchObject({ sets: 4, targetReps: 5 });
  });

  it('puts explosive openers first only in Power weeks 9–11', () => {
    const power = getDayPlan('upperA', 9);
    expect(power.items[0]).toMatchObject({ name: 'Plyo Push-Ups', sets: 3, targetReps: 5, explosive: true, equip: 'bw' });
    expect(power.items.find((i) => i.name === 'Bench Press')).toMatchObject({ sets: 5, targetReps: 5 });
    expect(getDayPlan('lowerA', 10).items[0].name).toBe('Box Jumps');
    expect(getDayPlan('upperB', 11).items[0].name).toBe('Med Ball Slams');
    expect(getDayPlan('lowerB', 9).items[0].name).toBe('Kettlebell Swings');
    expect(getDayPlan('upperA', 1).items.some((i) => i.explosive)).toBe(false);
    expect(getDayPlan('upperA', 5).items.some((i) => i.explosive)).toBe(false);
    expect(getDayPlan('upperA', 4).items.some((i) => i.explosive)).toBe(false);
    expect(getDayPlan('upperA', 12).items.some((i) => i.explosive)).toBe(false);
  });

  it('replaces Close-Grip Lat Pulldown with Pull-Ups and drops Lower B Leg Curl', () => {
    const upperB = getDayPlan('upperB', 1);
    expect(upperB.items.map((i) => i.name)).toContain('Pull-Ups');
    expect(upperB.items.map((i) => i.name)).not.toContain('Close-Grip Lat Pulldown');
    expect(upperB.items.find((i) => i.name === 'Pull-Ups')).toMatchObject({
      sets: 3,
      targetReps: 8,
      loadable: true,
    });
    expect(getDayPlan('upperB', 5).items.find((i) => i.name === 'Pull-Ups')).toMatchObject({ sets: 4, targetReps: 6 });
    expect(getDayPlan('upperB', 9).items.find((i) => i.name === 'Pull-Ups')).toMatchObject({ sets: 5, targetReps: 5 });
    const lowerB = getDayPlan('lowerB', 1).items.map((i) => i.name);
    expect(lowerB[0]).toBe('Deadlift');
    expect(lowerB).not.toContain('Leg Curl');
    expect(getDayPlan('lowerA', 1).items.map((i) => i.name)).toContain('Hack Squat');
    expect(getDayPlan('lowerA', 1).items.map((i) => i.name)).not.toContain('Back Squat');
  });

  it('adds timed core finishers', () => {
    expect(getDayPlan('lowerA', 1).items.find((i) => i.name === 'Plank')).toMatchObject({
      sets: 3,
      targetReps: 45,
      timed: true,
      equip: 'bw',
    });
    expect(getDayPlan('lowerB', 1).items.find((i) => i.name === "Farmer's Walk")).toMatchObject({
      sets: 3,
      targetReps: 45,
      timed: true,
      each: true,
    });
    expect(getDayPlan('upperB', 1).items.find((i) => i.name === 'Cable Woodchoppers')).toMatchObject({
      sets: 3,
      targetReps: 12,
    });
  });
});

describe('deload weeks', () => {
  it('cuts every lift to 2 sets, drops explosive work, and keeps easy cardio', () => {
    const upper = getDayPlan('upperA', 4);
    expect(upper.items.filter((i) => !i.cardio).every((i) => i.sets === 2)).toBe(true);
    expect(upper.items.find((i) => i.name === 'Bench Press').targetReps).toBe(10);
    expect(getDayPlan('upperA', 8).items.find((i) => i.name === 'Bench Press')).toMatchObject({ sets: 2, targetReps: 6 });
    expect(getDayPlan('upperA', 12).items.find((i) => i.name === 'Bench Press')).toMatchObject({ sets: 2, targetReps: 5 });
    expect(getDayPlan('cardio', 4).items.map((i) => i.name)).toEqual(['Incline Walk']);
    expect(getDayPlan('cardio', 8).items.map((i) => i.name)).toEqual(['Incline Walk']);
    expect(getDayPlan('cardio', 3).items.map((i) => i.minutes)).toEqual([45]);
    expect(getDayPlan('cardio', 5).items.map((i) => i.minutes)).toEqual([20, 25]);
  });

  it('starts a deload about 10% lighter, rounded down to the equipment step', () => {
    const item = { ...bench, sets: 2, targetReps: 10, deload: true };
    expect(nextTarget(item, [session('d1', 40, [10, 10, 10])])).toMatchObject({ weight: 36, reps: 10, reason: 'week-deload' });
  });

  it('does not treat deload misses as a 3-session stall, and does not lower the next block baseline', () => {
    const history = [
      session('deload', 36, [10, 8], { targetSets: 2, deload: true }),
      session('w3', 40, [10, 10, 10]),
      session('w2', 40, [10, 9, 8]),
      session('w1', 40, [10, 9, 8]),
    ];
    const strength = { ...bench, sets: 4, targetReps: 6 };
    expect(nextTarget(strength, history)).toMatchObject({ weight: 44, reps: 6, reason: 'scale' });
    expect(nextTarget(strength, history).reason).not.toBe('deload');
  });
});

describe('block weight scaling', () => {
  it('adds 10% when a lift first moves to 6-rep sets', () => {
    const item = { ...bench, sets: 4, targetReps: 6 };
    expect(nextTarget(item, [session('d1', 40, [10, 10, 10])])).toMatchObject({ weight: 44, reps: 6, reason: 'scale' });
  });

  it('adds 15% when a lift first moves to 5-rep sets', () => {
    const item = { ...bench, sets: 5, targetReps: 5 };
    expect(nextTarget(item, [session('d1', 44, [6, 6, 6, 6], { targetReps: 6, targetSets: 4 })])).toMatchObject({
      weight: 50.5,
      reps: 5,
      reason: 'scale',
    });
  });

  it('adds 20% when Deadlift first moves to 3-rep sets', () => {
    const item = { ...deadlift, sets: 5, targetReps: 3 };
    expect(nextTarget(item, [session('d1', 80, [5, 5, 5, 5], { targetReps: 5, targetSets: 4 })])).toMatchObject({
      weight: 96,
      reps: 3,
      reason: 'scale',
    });
  });

  it('keeps auto-progression inside a block at that block’s sets and reps', () => {
    const item = { ...bench, sets: 4, targetReps: 6 };
    const hit = session('d1', 44, [6, 6, 6, 6], { targetReps: 6, targetSets: 4 });
    expect(nextTarget(item, [hit])).toMatchObject({ weight: 44.5, reps: 6, reason: 'up' });
    const miss = session('d1', 44, [6, 6, 5, 6], { targetReps: 6, targetSets: 4 });
    expect(nextTarget(item, [miss])).toMatchObject({ weight: 44, reps: 6, reason: 'same' });
  });

  it('returns to the last 10-rep working weight when Muscle starts again', () => {
    const item = { ...bench, sets: 3, targetReps: 10 };
    const history = [
      session('power', 50.5, [5, 5, 5, 5, 5], { targetReps: 5, targetSets: 5 }),
      session('strength', 44, [6, 6, 6, 6], { targetReps: 6, targetSets: 4 }),
      session('muscle', 40, [10, 10, 10]),
    ];
    expect(nextTarget(item, history)).toMatchObject({ weight: 40.5, reps: 10, reason: 'up' });
  });
});

describe('rest durations', () => {
  it('defaults rest from the set type', () => {
    expect(restSecondsFor({ targetReps: 10 })).toBe(90);
    expect(restSecondsFor({ targetReps: 12 })).toBe(90);
    expect(restSecondsFor({ targetReps: 6 })).toBe(150);
    expect(restSecondsFor({ targetReps: 5 })).toBe(180);
    expect(restSecondsFor({ targetReps: 3 })).toBe(180);
    expect(restSecondsFor({ explosive: true, targetReps: 5 })).toBe(90);
    expect(restSecondsFor({ timed: true, targetReps: 45 })).toBe(90);
  });
});

describe('pastSessions deload flag', () => {
  it('marks planned deload days so later blocks can ignore them', () => {
    const workouts = [
      { program: PROGRAM_ID, exercise: 'Bench Press', weight: 36, reps: 10, d: '2026-10-26', targetSets: 2, targetReps: 10, deload: true },
      { program: PROGRAM_ID, exercise: 'Bench Press', weight: 36, reps: 10, d: '2026-10-26', targetSets: 2, targetReps: 10, deload: true },
      { program: PROGRAM_ID, exercise: 'Bench Press', weight: 40, reps: 10, d: '2026-10-19', targetSets: 3, targetReps: 10 },
    ];
    const sessions = pastSessions(workouts, 'Bench Press', '2026-11-02', (w) => w.d);
    expect(sessions[0]).toMatchObject({ dateId: '2026-10-26', deload: true, targetSets: 2 });
    expect(sessions[1]).toMatchObject({ dateId: '2026-10-19', deload: false });
  });
});

describe('Pull-Ups and timed core logging helpers', () => {
  it('keeps assisted pull-up loads and shows bodyweight cleanly', () => {
    expect(typedWeight('-10', { allowNegative: true })).toBe(-10);
    expect(typedWeight('BW')).toBe(null);
    expect(formatKg('BW')).toBe('BW');
    expect(formatKg(-10)).toBe('-10kg');
    expect(formatKg(5)).toBe('5kg');
  });

  it('offers swaps for the new plan lifts', () => {
    expect(swapChoices('Pull-Ups', ['Pull-Ups'])).toEqual(expect.arrayContaining(['Lat Pulldown']));
    expect(swapChoices('Deadlift', ['Deadlift'])).toEqual(expect.arrayContaining(['Dumbbell Romanian Deadlift']));
    expect(swapChoices('Plank', ['Plank']).length).toBeGreaterThan(0);
    expect(swapChoices("Farmer's Walk", ["Farmer's Walk"]).length).toBeGreaterThan(0);
    expect(swapChoices('Plyo Push-Ups', ['Plyo Push-Ups']).length).toBeGreaterThan(0);
  });
});
