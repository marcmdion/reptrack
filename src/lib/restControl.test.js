import { describe, expect, it } from 'vitest';
import { resumeRest, shouldShowRestNotification, shouldStartPreset } from './restControl.js';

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

describe('resumeRest', () => {
  const saved = { endsAt: 10_000, totalSeconds: 90 };

  it('continues a rest that is still running', () => {
    expect(resumeRest(saved, 5_000)).toEqual({ action: 'resume', endsAt: 10_000, totalSeconds: 90 });
  });

  it('shows the finish flash only for a few seconds, then drops it', () => {
    expect(resumeRest(saved, 12_000)).toEqual({ action: 'done' });
    expect(resumeRest(saved, 20_000)).toEqual({ action: 'clear' });
    expect(resumeRest(null)).toEqual({ action: 'clear' });
    expect(resumeRest({ endsAt: 500_000, totalSeconds: 90 }, 0)).toEqual({ action: 'clear' });
  });
});

describe('shouldShowRestNotification', () => {
  it('stays quiet while a window is visible and alerts when every window is hidden', () => {
    expect(shouldShowRestNotification([])).toBe(true);
    expect(shouldShowRestNotification([{ visibilityState: 'hidden' }])).toBe(true);
    expect(shouldShowRestNotification([{ visibilityState: 'hidden' }, { visibilityState: 'visible' }])).toBe(false);
  });
});
