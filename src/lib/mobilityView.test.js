import { describe, expect, it } from 'vitest';
import { storedMobilitySeconds } from './mobilityView.js';

describe('storedMobilitySeconds', () => {
  it('keeps a duration the Mobility tab actually offers', () => {
    expect(storedMobilitySeconds('45')).toBe(45);
    expect(storedMobilitySeconds(90)).toBe(90);
  });

  it('ignores empty or unknown values so the tab can start clean', () => {
    expect(storedMobilitySeconds(null)).toBe(0);
    expect(storedMobilitySeconds('12')).toBe(0);
    expect(storedMobilitySeconds('nope')).toBe(0);
  });
});
