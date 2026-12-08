import { describe, expect, it } from 'vitest';
import { shouldStartPreset } from './restControl.js';

describe('shouldStartPreset', () => {
  it('starts a rest from a preset tap', () => {
    expect(shouldStartPreset(false, 90)).toBe(true);
    expect(shouldStartPreset(false, '60')).toBe(true);
  });

  it('does not start the 90s preset when Stop was pressed, including after the timer finished', () => {
    expect(shouldStartPreset(true, 90)).toBe(false);
    expect(shouldStartPreset(false, 0)).toBe(false);
    expect(shouldStartPreset(false, NaN)).toBe(false);
  });
});
