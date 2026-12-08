import { describe, expect, it } from 'vitest';
import { daysUntilDate, raceCard } from './race.js';
import { getLocalDateId } from './utils.js';

describe('daysUntilDate', () => {
  it('counts local calendar days, including across a month', () => {
    expect(daysUntilDate('2026-12-08', '2026-12-13')).toBe(5);
    expect(daysUntilDate('2026-12-13', '2026-12-13')).toBe(0);
    expect(daysUntilDate('2026-12-14', '2026-12-13')).toBe(-1);
    expect(daysUntilDate('2026-11-30', '2026-12-13')).toBe(13);
  });
});

describe('raceCard', () => {
  it('names the race, the date, and the days left', () => {
    expect(raceCard('2026-12-08')).toMatchObject({
      days: 5,
      raceWeek: true,
      tip: 'Keep legs fresh',
      text: 'Canterbury Half Marathon · Sun 13 Dec 2026 · 5 days to go',
    });
  });

  it('shows the card on race day and hides it the day after', () => {
    expect(raceCard('2026-12-13')?.text).toBe('Canterbury Half Marathon · Sun 13 Dec 2026 · 0 days to go');
    expect(raceCard('2026-12-14')).toBeNull();
  });

  it('follows the local calendar day across midnight, not a UTC instant', () => {
    const raceMorning = getLocalDateId(new Date(2026, 11, 13, 0, 5));
    const nightBefore = getLocalDateId(new Date(2026, 11, 12, 23, 55));
    expect(raceCard(raceMorning)?.days).toBe(0);
    expect(raceCard(nightBefore)?.days).toBe(1);
  });

  it('saves the legs tip for race week', () => {
    expect(raceCard('2026-12-07')?.tip).toBe('Keep legs fresh');
    expect(raceCard('2026-12-06')?.tip).toBe('');
    expect(raceCard('2026-12-06')?.days).toBe(7);
  });
});
