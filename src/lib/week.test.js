import { describe, expect, it } from 'vitest';
import { dayKeyForDate } from './program.js';
import { isTrainingWeekComplete, trainingWeekStreak, weekDateIds } from './week.js';

const session = (done, upcoming = false) => ({ rest: false, done, upcoming });
const rest = (done = false) => ({ rest: true, done, upcoming: false });
const doneWeek = [
  session(true), session(true), session(true), session(true), session(true), session(true), rest(false),
];

describe('weekDateIds', () => {
  it('returns Monday through Sunday for a Tuesday', () => {
    expect(weekDateIds('2026-12-08')).toEqual([
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13',
    ]);
  });

  it('starts on Monday for a Sunday, including across a DST fallback', () => {
    expect(weekDateIds('2026-12-13')).toEqual([
      '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13',
    ]);
    // 5 Apr 2026 is the New Zealand fallback Sunday. Calendar days, not 24-hour jumps.
    expect(weekDateIds('2026-04-05')).toEqual([
      '2026-03-30', '2026-03-31', '2026-04-01', '2026-04-02', '2026-04-03', '2026-04-04', '2026-04-05',
    ]);
  });
});

describe('isTrainingWeekComplete', () => {
  it('counts the week done when every planned session is logged and Sunday is not', () => {
    expect(dayKeyForDate('2026-12-13')).toBe('rest');
    const days = weekDateIds('2026-12-08').map((id) => ({
      rest: dayKeyForDate(id) === 'rest',
      done: dayKeyForDate(id) !== 'rest',
    }));
    expect(days[6]).toEqual({ rest: true, done: false });
    expect(isTrainingWeekComplete(days)).toBe(true);
  });

  it('is not complete when a planned day was missed', () => {
    const days = doneWeek.map((d, i) => (i === 1 ? session(false) : d));
    expect(isTrainingWeekComplete(days)).toBe(false);
  });
});

describe('trainingWeekStreak', () => {
  it('keeps the streak through an undone Sunday and an in-progress week', () => {
    const openWeek = [
      session(true),
      session(false, true),
      session(false, true),
      session(false, true),
      session(false, true),
      session(false, true),
      rest(false),
    ];
    expect(isTrainingWeekComplete(openWeek)).toBe(false);
    expect(trainingWeekStreak([openWeek, doneWeek, doneWeek])).toBe(2);
  });

  it('breaks the streak on a missed planned day', () => {
    const missed = [session(false), session(false, true), session(false, true), session(false, true), session(false, true), session(false, true), rest(false)];
    expect(trainingWeekStreak([missed, doneWeek])).toBe(0);
    expect(trainingWeekStreak([doneWeek, missed, doneWeek])).toBe(1);
  });
});
