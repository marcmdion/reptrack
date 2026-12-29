import { describe, expect, it } from 'vitest';
import { latestEntryOnDate, rolledLogDateId, firestoreListenErrorMessage } from './utils.js';
import { canUndoLoggedSet } from './planView.js';
import { chartDateIds, shouldRebuildExerciseSelect } from './chartView.js';
import { isPersonalRecord } from './progress.js';
import { restFromStorageEvent } from './restControl.js';

const ts = (y, m, d, h = 12) => ({ toDate: () => new Date(y, m - 1, d, h) });

describe('latestEntryOnDate', () => {
  it('finds body weight by the local calendar day, not a locale date string', () => {
    const entries = [
      { id: 'old', weight: 80, dateStr: '12/28/2026', timestamp: ts(2026, 12, 28) },
      { id: 'today', weight: 79.4, dateStr: '29/12/2026', timestamp: ts(2026, 12, 29) },
    ];
    expect(latestEntryOnDate(entries, '2026-12-29')?.id).toBe('today');
    expect(latestEntryOnDate(entries, '2026-12-27')).toBeNull();
  });

  it('keeps the newest entry when a day has more than one', () => {
    const entries = [
      { id: 'morning', timestamp: ts(2026, 12, 29, 8) },
      { id: 'evening', timestamp: ts(2026, 12, 29, 18) },
    ];
    expect(latestEntryOnDate(entries, '2026-12-29')?.id).toBe('evening');
  });
});

describe('canUndoLoggedSet', () => {
  const expected = { weight: 32, reps: 10 };

  it('allows undo before the snapshot arrives', () => {
    expect(canUndoLoggedSet(undefined, expected)).toBe(true);
  });

  it('allows undo when the logged set is unchanged', () => {
    expect(canUndoLoggedSet({ weight: 32, reps: 10 }, expected)).toBe(true);
  });

  it('blocks undo after the set was edited', () => {
    expect(canUndoLoggedSet({ weight: 35, reps: 10 }, expected)).toBe(false);
    expect(canUndoLoggedSet({ weight: 32, reps: 8 }, expected)).toBe(false);
  });
});

describe('chartDateIds', () => {
  it('keeps the same month and day in different years apart', () => {
    const ids = chartDateIds([
      { timestamp: ts(2025, 12, 29) },
      { timestamp: ts(2026, 12, 29) },
    ]);
    expect(ids).toEqual(['2025-12-29', '2026-12-29']);
  });
});

describe('shouldRebuildExerciseSelect', () => {
  it('rebuilds only when the exercise list actually changes', () => {
    expect(shouldRebuildExerciseSelect('Bench Press\nRow', 'Bench Press\nRow')).toBe(false);
    expect(shouldRebuildExerciseSelect('Bench Press', 'Bench Press\nRow')).toBe(true);
    expect(shouldRebuildExerciseSelect('', 'Bench Press')).toBe(true);
  });
});

describe('isPersonalRecord first day', () => {
  const day1 = { weight: 60, reps: 10, timestamp: ts(2026, 12, 1) };

  it('is not a PR against an earlier set on the same first day', () => {
    expect(isPersonalRecord(
      { weight: 65, reps: 10, timestamp: ts(2026, 12, 1) },
      [day1],
    )).toBe(false);
  });

  it('is a PR on a later day when the load beats the earlier session', () => {
    expect(isPersonalRecord(
      { weight: 65, reps: 10, timestamp: ts(2026, 12, 8) },
      [day1],
    )).toBe(true);
  });
});

describe('rolledLogDateId', () => {
  it('moves the log date forward when midnight passed and the picker was still on today', () => {
    expect(rolledLogDateId('2026-12-29', '2026-12-29', '2026-12-30')).toBe('2026-12-30');
  });

  it('leaves a date the user picked on purpose', () => {
    expect(rolledLogDateId('2026-12-20', '2026-12-29', '2026-12-30')).toBe('2026-12-20');
  });
});

describe('firestoreListenErrorMessage', () => {
  it('asks to close other tabs when IndexedDB is blocked', () => {
    expect(firestoreListenErrorMessage({
      message: 'Cannot upgrade IndexedDB schema while another tab is open. Close all tabs that access Firestore and reload this page to proceed.',
    })).toMatch(/other RepTrack tabs/i);
  });

  it('falls back to a connection message', () => {
    expect(firestoreListenErrorMessage(new Error('offline'))).toMatch(/connection/i);
  });
});

describe('restFromStorageEvent', () => {
  it('resumes a rest another tab started', () => {
    expect(restFromStorageEvent(JSON.stringify({ endsAt: 10_000, totalSeconds: 90 }), 5_000))
      .toEqual({ action: 'resume', endsAt: 10_000, totalSeconds: 90 });
  });

  it('clears when the other tab stopped the rest', () => {
    expect(restFromStorageEvent(null, 5_000)).toEqual({ action: 'clear' });
  });
});
