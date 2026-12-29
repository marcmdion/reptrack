import { describe, expect, it } from 'vitest';
import { insightsSummary, sessionDaysThisWeek } from './insightsView.js';

const ts = (id) => {
  const [y, m, d] = id.split('-').map(Number);
  return { toDate: () => new Date(y, m - 1, d, 12) };
};

describe('sessionDaysThisWeek', () => {
  it('counts unique training days from Monday through Sunday', () => {
    const workouts = [
      { timestamp: ts('2026-12-28') },
      { timestamp: ts('2026-12-28') },
      { timestamp: ts('2026-12-29') },
      { timestamp: ts('2026-12-21') },
    ];
    expect(sessionDaysThisWeek(workouts, '2026-12-29')).toBe(2);
  });

  it('treats Sunday as the last day of the week, not the first', () => {
    const workouts = [
      { timestamp: ts('2026-12-27') },
      { timestamp: ts('2026-12-28') },
    ];
    expect(sessionDaysThisWeek(workouts, '2026-12-27')).toBe(1);
  });
});

describe('insightsSummary', () => {
  it('shows sessions and the latest body weight on one line', () => {
    expect(insightsSummary({ sessionCount: 3, lastBodyWeight: 79.4 }))
      .toBe('3 sessions this week · 79.4kg');
    expect(insightsSummary({ sessionCount: 1, lastBodyWeight: null }))
      .toBe('1 session this week');
    expect(insightsSummary({ sessionCount: 2, lastBodyWeight: 80, recentCount: 9 }))
      .toBe('2 sessions this week · 9 in 4 weeks · 80kg');
  });
});
