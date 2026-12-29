import { describe, expect, it } from 'vitest';
import { detrainPlan } from './detraining.js';
import { PROGRAM_ID, programDays, stepWeight, weekSchedule } from './program.js';
import {
  formatKg,
  logDate,
  mergeTarget,
  mondayFirstOrder,
  progressSummary,
  resolveDayKey,
  setCircleKind,
  shortDayLabel,
  typedWeight,
} from './planView.js';

const dateIdOf = (w) => w.dateId;

describe('formatKg', () => {
  it('shows whole and half kilos', () => {
    expect(formatKg(35)).toBe('35kg');
    expect(formatKg('42.5')).toBe('42.5kg');
    expect(formatKg(7.25)).toBe('7.3kg');
  });

  it('marks dumbbell weights as each', () => {
    expect(formatKg(12, true)).toBe('12kg ea');
  });

  it('shows bodyweight as BW', () => {
    expect(formatKg('BW', true)).toBe('BW');
  });
});

describe('logDate', () => {
  it('logs at local noon with the offset as seconds', () => {
    const d = logDate('2026-12-12', 3);
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 12]);
    expect([d.getHours(), d.getMinutes(), d.getSeconds()]).toEqual([12, 0, 3]);
  });

  it('keeps sets in order on the same day', () => {
    expect(logDate('2026-12-12', 0) < logDate('2026-12-12', 1)).toBe(true);
  });
});

describe('resolveDayKey', () => {
  const monday = '2026-10-05';

  it('uses the weekday schedule by default', () => {
    expect(resolveDayKey(monday, null, [], dateIdOf)).toBe('upperA');
    expect(resolveDayKey('2026-10-04', null, [], dateIdOf)).toBe('rest');
  });

  it('shows the day already logged on that date', () => {
    const workouts = [{ program: PROGRAM_ID, programDay: 'lowerB', dateId: monday }];
    expect(resolveDayKey(monday, null, workouts, dateIdOf)).toBe('lowerB');
  });

  it('ignores logs from another program or another date', () => {
    const workouts = [
      { program: 'old-program', programDay: 'lowerB', dateId: monday },
      { program: PROGRAM_ID, programDay: 'cardio', dateId: '2026-10-06' },
    ];
    expect(resolveDayKey(monday, null, workouts, dateIdOf)).toBe('upperA');
  });

  it('lets a picked day win, but only for its own date', () => {
    const workouts = [{ program: PROGRAM_ID, programDay: 'lowerB', dateId: monday }];
    const override = { dateId: monday, dayKey: 'cardio' };
    expect(resolveDayKey(monday, override, workouts, dateIdOf)).toBe('cardio');
    expect(resolveDayKey('2026-10-06', override, [], dateIdOf)).toBe('lowerA');
  });
});

describe('mergeTarget', () => {
  const computed = { weight: 40, reps: 10, sets: 3 };

  it('uses the program suggestion before any set is logged', () => {
    expect(mergeTarget(computed, [], undefined)).toEqual({ ...computed, weight: 40, savedWeight: 40, reps: 10 });
  });

  it('keeps the weight and reps planned when the first set was logged', () => {
    const docs = [{ weight: 37.5, plannedWeight: 37.5, reps: 10, targetReps: 8 }];
    const t = mergeTarget(computed, docs, undefined);
    expect(t.weight).toBe(37.5);
    expect(t.savedWeight).toBe(37.5);
    expect(t.reps).toBe(8);
  });

  it('keeps the plan after a set was edited to a different weight', () => {
    const docs = [
      { weight: 40, plannedWeight: 40, reps: 10, targetReps: 10 },
      { weight: 35, plannedWeight: 40, reps: 10, targetReps: 10 },
    ];
    expect(mergeTarget(computed, docs, undefined).weight).toBe(40);
  });

  it('falls back to the last set weight for older sets with no plan stored', () => {
    const docs = [{ weight: 32.5, reps: 10 }];
    const t = mergeTarget(computed, docs, undefined);
    expect(t.weight).toBe(32.5);
    expect(t.reps).toBe(10);
  });

  it('lets a stepper weight win but keeps the saved weight for edits', () => {
    const docs = [{ weight: 40, plannedWeight: 40, reps: 10 }];
    const t = mergeTarget(computed, docs, 42.5);
    expect(t.weight).toBe(42.5);
    expect(t.savedWeight).toBe(40);
  });

  it('treats a zero stepper weight as a real choice', () => {
    expect(mergeTarget(computed, [], 0).weight).toBe(0);
  });
});

describe('typedWeight', () => {
  it('keeps 32kg and other loads that are not on the equipment step', () => {
    expect(typedWeight('32')).toBe(32);
    expect(typedWeight('32.0')).toBe(32);
    expect(typedWeight(' 32kg ')).toBe(32);
    expect(typedWeight('31.3')).toBe(31.3);
  });

  it('rejects empty or nonsense so the previous weight can stay', () => {
    expect(typedWeight('')).toBeNull();
    expect(typedWeight('kg')).toBeNull();
    expect(typedWeight('-4')).toBeNull();
  });
});

describe('welcome-back then log 32kg', () => {
  const hack = { name: 'Hack Squat', start: 50, equip: 'heavy' };
  const computed = { weight: 70, reps: 10, sets: 3 };

  it('applies the lighter start, then logs a typed 32kg instead of the nearest step', () => {
    const advice = detrainPlan({
      exercise: 'Hack Squat',
      beforeDateId: '2026-12-30',
      todayWeight: 65,
      equip: 'heavy',
      logs: [{ exercise: 'Hack Squat', dateId: '2026-11-25', weight: 65 }],
    });
    expect(advice.suggest).toBe(52.5);

    const applied = mergeTarget(computed, [], advice.suggest);
    expect(applied.weight).toBe(52.5);

    // Heavy kit steps +5 / −2.5, so 32 is not reachable from 52.5 with the buttons.
    let stepped = applied.weight;
    const reachable = new Set();
    for (let i = 0; i < 20; i++) {
      reachable.add(stepped);
      stepped = stepWeight(hack, stepped, -1);
    }
    expect(reachable.has(32)).toBe(false);

    const typed = typedWeight('32');
    const logged = mergeTarget(computed, [], typed);
    expect(logged.weight).toBe(32);
  });
});

describe('setCircleKind', () => {
  it('tells apart empty, hit, over and under', () => {
    expect(setCircleKind(undefined, 10)).toBe('empty');
    expect(setCircleKind(null, 10)).toBe('empty');
    expect(setCircleKind(10, 10)).toBe('hit');
    expect(setCircleKind(12, 10)).toBe('over');
    expect(setCircleKind(7, 10)).toBe('under');
    expect(setCircleKind(0, 10)).toBe('under');
  });
});

describe('progressSummary', () => {
  it('counts sets until every one is done', () => {
    expect(progressSummary(3, 12)).toEqual({ finished: false, text: '3 / 12 done' });
    expect(progressSummary(12, 12)).toEqual({ finished: true, text: 'Session complete' });
  });

  it('never calls an empty day complete', () => {
    expect(progressSummary(0, 0)).toEqual({ finished: false, text: '0 / 0 done' });
  });
});

describe('day picker helpers', () => {
  it('shortens Upper and Lower', () => {
    expect(shortDayLabel('Upper A')).toBe('Up A');
    expect(shortDayLabel('Lower B')).toBe('Lo B');
    expect(shortDayLabel('Cardio')).toBe('Cardio');
  });

  it('puts Monday first and Sunday last', () => {
    expect(weekSchedule.map((_, dow) => mondayFirstOrder(dow))).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });

  it('has a short label for every scheduled day', () => {
    for (const key of weekSchedule) expect(shortDayLabel(programDays[key].label).length).toBeGreaterThan(0);
  });
});
