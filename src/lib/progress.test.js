import { describe, expect, it } from 'vitest';
import { isPersonalRecord, progressLine } from './progress.js';

describe('progressLine', () => {
  it('shows last reps and whether today is heavier', () => {
    expect(progressLine(
      { weight: 62.5, weights: [62.5, 62.5, 62.5], reps: [10, 10, 9] },
      65,
    )).toBe('Last 62.5kg · 10/10/9 → Today 65kg ↑');
  });

  it('uses = when the load did not change and ↓ when it dropped', () => {
    expect(progressLine({ weight: 65, reps: [10, 10, 10] }, 65))
      .toBe('Last 65kg · 10/10/10 → Today 65kg =');
    expect(progressLine({ weight: 70, reps: [8] }, 65))
      .toBe('Last 70kg · 8 → Today 65kg ↓');
  });

  it('compares a mixed session to its lightest load', () => {
    expect(progressLine(
      { weight: 35, weights: [35, 30, 35], reps: [10, 10, 10] },
      30.5,
    )).toBe('Last 35/30/35kg · 10/10/10 → Today 30.5kg ↑');
  });

  it('keeps bodyweight as a same-load line', () => {
    expect(progressLine({ weight: 'BW', reps: [10, 10] }, 'BW'))
      .toBe('Last BW · 10/10 → Today BW =');
    expect(progressLine({ weight: 'bw', reps: [8] }, 'bw'))
      .toBe('Last BW · 8 → Today BW =');
  });

  it('reads a numeric string the same as a number', () => {
    expect(progressLine({ weight: '60', reps: [10] }, '62.5'))
      .toBe('Last 60kg · 10 → Today 62.5kg ↑');
  });
});

describe('isPersonalRecord', () => {
  const prior = { weight: 60, reps: 10 };

  it('is a PR when the load is heavier even if the estimate is not', () => {
    // 60 × 10 estimates 80. 62.5 × 8 estimates 79.17, but 62.5 beats 60.
    expect(isPersonalRecord({ weight: 62.5, reps: 8 }, [prior])).toBe(true);
  });

  it('is a PR when the estimate is higher even if the load is lighter', () => {
    // 55 × 15 estimates 82.5, which beats 80, and 55 does not beat 60.
    expect(isPersonalRecord({ weight: 55, reps: 15 }, [prior])).toBe(true);
  });

  it('is not a PR on a tie, a lighter set, bodyweight, cardio, or a first log', () => {
    expect(isPersonalRecord({ weight: 60, reps: 10 }, [prior])).toBe(false);
    expect(isPersonalRecord({ weight: 50, reps: 8 }, [prior])).toBe(false);
    expect(isPersonalRecord({ weight: 'BW', reps: 12 }, [prior])).toBe(false);
    expect(isPersonalRecord({ weight: 100, reps: 10, cardio: true }, [prior])).toBe(false);
    expect(isPersonalRecord({ weight: 40, reps: 10 }, [])).toBe(false);
    expect(isPersonalRecord({ weight: 'bw', reps: 12 }, [prior])).toBe(false);
    expect(isPersonalRecord({ weight: '62.5', reps: '8' }, [{ weight: '60', reps: '10' }])).toBe(true);
    // Stored cardio is minutes in the weight field and zero reps, with no cardio flag.
    expect(isPersonalRecord({ weight: 30, reps: 0 }, [{ weight: 20, reps: 10 }])).toBe(false);
    expect(isPersonalRecord({ weight: 70, reps: 5 }, [{ weight: 100, reps: 0 }, prior])).toBe(true);
  });
});
