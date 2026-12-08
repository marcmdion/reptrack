import { describe, expect, it } from 'vitest';
import { detrainPlan, rampLine, welcomeLine } from './detraining.js';

const log = (dateId, weight, extra = {}) => ({ exercise: 'Hack Squat', dateId, weight, ...extra });

function plan(overrides) {
  return detrainPlan({
    exercise: 'Hack Squat',
    beforeDateId: '2026-12-08',
    todayWeight: 65,
    equip: 'heavy',
    logs: [log('2026-11-10', 65)],
    ...overrides,
  });
}

describe('detrainPlan', () => {
  it('suggests nothing before 14 days, including the day before the first band', () => {
    expect(plan({ logs: [log('2026-11-25', 65)] })).toBeNull();
    expect(plan({ logs: [log('2026-12-08', 65)] })).toBeNull();
    expect(plan({ logs: [] })).toBeNull();
  });

  it('cuts 10% from day 14 through 27, 20% from 28, 30% from 56, and 40% from 90', () => {
    expect(plan({ logs: [log('2026-11-24', 100)], todayWeight: 100 }).percent).toBe(0.1);
    expect(plan({ logs: [log('2026-11-11', 100)], todayWeight: 100 }).percent).toBe(0.1);
    expect(plan({ logs: [log('2026-11-10', 100)], todayWeight: 100 }).percent).toBe(0.2);
    expect(plan({ logs: [log('2026-10-14', 100)], todayWeight: 100 }).percent).toBe(0.2);
    expect(plan({ logs: [log('2026-10-13', 100)], todayWeight: 100 }).percent).toBe(0.3);
    expect(plan({ logs: [log('2026-09-10', 100)], todayWeight: 100 }).percent).toBe(0.3);
    expect(plan({ logs: [log('2026-09-09', 100)], todayWeight: 100 }).percent).toBe(0.4);
  });

  it('rounds 65kg minus 20% to the nearest 2.5kg', () => {
    const advice = plan({ logs: [log('2026-11-03', 65)] });
    expect(advice.suggest).toBe(52.5);
    expect(advice.weeks).toBe(5);
    expect(welcomeLine(advice)).toBe('Welcome back · 5 weeks off · suggest 52.5kg (-20%)');
  });

  it('rounds a barbell to the nearest 0.5kg and will not go under the bar', () => {
    expect(plan({
      equip: 'barbell',
      todayWeight: 62.5,
      logs: [log('2026-11-24', 62.5)],
    }).suggest).toBe(56.5);

    expect(plan({
      equip: 'barbell',
      todayWeight: 25,
      logs: [log('2026-09-09', 25)],
    }).suggest).toBe(20);

    expect(plan({
      equip: 'barbell',
      todayWeight: 17.5,
      logs: [log('2026-09-09', 17.5)],
    })).toBeNull();
  });

  it('uses 1kg dumbbell steps under 10kg and 0.5kg from 10kg', () => {
    expect(plan({
      equip: 'dumbbell',
      todayWeight: 8,
      logs: [log('2026-11-24', 8)],
    }).suggest).toBe(7);

    expect(plan({
      equip: 'dumbbell',
      todayWeight: 12,
      logs: [log('2026-11-24', 12)],
    }).suggest).toBe(11);
  });

  it('uses the latest real working weight, skipping bodyweight, cardio, and today', () => {
    const logs = [
      log('2026-10-01', 40),
      log('2026-11-01', 'BW'),
      log('2026-11-20', 30, { cardio: true }),
      log('2026-11-03', 70),
      log('2026-11-03', 60),
      log('2026-12-08', 80),
    ];
    const advice = plan({ logs, todayWeight: 60 });
    expect(advice.lastWeight).toBe(60);
    expect(advice.suggest).toBe(47.5);
  });

  it('skips a bodyweight or cardio exercise, and the first time an exercise is logged', () => {
    expect(plan({ todayWeight: 'BW' })).toBeNull();
    expect(plan({ todayWeight: 'bw' })).toBeNull();
    expect(plan({ equip: 'bw', todayWeight: 'BW' })).toBeNull();
    expect(plan({ cardio: true })).toBeNull();
    expect(plan({ logs: [log('2026-11-01', 'bw')] })).toBeNull();
    expect(plan({ logs: [log('2026-11-01', 20, { exercise: 'Other' })] })).toBeNull();
  });

  it('hides the suggestion once today is already at it, and hints to climb back', () => {
    const applied = plan({ todayWeight: 52.5, logs: [log('2026-11-03', 65)] });
    expect(applied.suggest).toBeNull();
    expect(applied.ramp).toBe(true);
    expect(rampLine(applied)).toBe("Next time add about 5–10% until you're back to 65kg.");

    const full = plan({ todayWeight: 65, logs: [log('2026-11-03', 65)] });
    expect(full.suggest).toBe(52.5);
    expect(full.ramp).toBe(false);

    expect(plan({
      todayWeight: 52.5,
      canApply: false,
      logs: [log('2026-11-03', 65)],
    }).suggest).toBeNull();
  });

  it('keeps the climb hint after he has logged the lighter weight, until he is back', () => {
    const logs = [log('2026-11-03', 65), log('2026-12-08', 52.5)];
    const next = detrainPlan({
      exercise: 'Hack Squat',
      beforeDateId: '2026-12-10',
      todayWeight: 55,
      equip: 'heavy',
      logs,
    });
    expect(next.suggest).toBeNull();
    expect(next.ramp).toBe(true);
    expect(next.lastWeight).toBe(65);
    expect(rampLine(next)).toBe("Next time add about 5–10% until you're back to 65kg.");

    expect(detrainPlan({
      exercise: 'Hack Squat',
      beforeDateId: '2026-12-10',
      todayWeight: 65,
      equip: 'heavy',
      logs,
    })).toBeNull();
  });

  it('cuts the newest layoff when he has been away again', () => {
    const advice = detrainPlan({
      exercise: 'Hack Squat',
      beforeDateId: '2026-12-30',
      todayWeight: 52.5,
      equip: 'heavy',
      logs: [log('2026-11-03', 65), log('2026-12-08', 52.5)],
    });
    expect(advice.percent).toBe(0.1);
    expect(advice.lastWeight).toBe(52.5);
    expect(advice.suggest).toBe(47.5);
  });
});
