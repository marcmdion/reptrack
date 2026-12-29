import { describe, expect, it } from 'vitest';
import { applyPlanSwaps, swapChoices } from './swapView.js';
import { lastExtraLog, shouldStartRest } from './planView.js';
import { previousMobilityIndex } from './mobilityView.js';
import { exerciseListNeedsWrite } from './exerciseList.js';

describe('swapChoices', () => {
  it('offers alternatives for a planned lift and hides names already on today', () => {
    expect(swapChoices('Hack Squat', ['Hack Squat', 'Leg Press'])).toEqual(['Goblet Squat']);
    expect(swapChoices('Unknown Lift', [])).toEqual([]);
  });
});

describe('applyPlanSwaps', () => {
  it('replaces a lift name for today and leaves the rest of the plan alone', () => {
    const items = [
      { name: 'Hack Squat', sets: 3 },
      { name: 'Leg Curl', sets: 3 },
    ];
    const swapped = applyPlanSwaps(items, { 'Hack Squat': 'Goblet Squat' });
    expect(swapped.map((item) => item.name)).toEqual(['Goblet Squat', 'Leg Curl']);
    expect(swapped[0].swappedFrom).toBe('Hack Squat');
    expect(items[0].name).toBe('Hack Squat');
  });
});

describe('shouldStartRest', () => {
  it('starts rest after a normal set and skips it after the last set of the workout', () => {
    expect(shouldStartRest({ supersetFirst: false, sessionFinished: false })).toBe(true);
    expect(shouldStartRest({ supersetFirst: true, sessionFinished: false })).toBe(false);
    expect(shouldStartRest({ supersetFirst: false, sessionFinished: true })).toBe(false);
  });
});

describe('lastExtraLog', () => {
  it('reuses the latest load, reps and set count for that exercise', () => {
    const workouts = [
      { exercise: 'Bench Press', weight: 42.5, reps: 8, setCount: 3 },
      { exercise: 'Bench Press', weight: 40, reps: 10, setCount: 3 },
    ];
    expect(lastExtraLog(workouts, 'Bench Press')).toEqual({ weight: 42.5, reps: 8, setCount: 3 });
    expect(lastExtraLog(workouts, 'Running')).toBe(null);
  });
});

describe('previousMobilityIndex', () => {
  it('moves back one exercise and stops at the first', () => {
    expect(previousMobilityIndex(4)).toBe(3);
    expect(previousMobilityIndex(0)).toBe(null);
  });
});

describe('exerciseListNeedsWrite', () => {
  it('writes only when the saved list or version is missing or different', () => {
    expect(exerciseListNeedsWrite(null, ['Bench Press'])).toBe(true);
    expect(exerciseListNeedsWrite({ listVersion: 2, list: ['Bench Press'] }, ['Bench Press'])).toBe(false);
    expect(exerciseListNeedsWrite({ listVersion: 1, list: ['Bench Press'] }, ['Bench Press'])).toBe(true);
    expect(exerciseListNeedsWrite({ listVersion: 2, list: ['Bench Press'] }, ['Bench Press', 'Hack Squat'])).toBe(true);
  });
});
