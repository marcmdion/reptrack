import { describe, expect, it } from 'vitest';
import { alreadyLoggedSet, logsLabel, mergePendingWorkouts, setLogKey } from './planView.js';
import { historyMatches, latestBodyWeight, sessionsInLastWeeks } from './insightsView.js';
import { overviewWorkouts } from './chartView.js';
import { nextMobilityIndex } from './mobilityView.js';

const ts = (id) => {
  const [y, m, d] = id.split('-').map(Number);
  return { toDate: () => new Date(y, m - 1, d, 12) };
};

describe('alreadyLoggedSet', () => {
  it('treats a claimed set as logged before the snapshot arrives', () => {
    const claimed = new Set([setLogKey('2026-12-29', 'Hack Squat', 0)]);
    expect(alreadyLoggedSet(claimed, [], '2026-12-29', 'Hack Squat', 0)).toBe(true);
    expect(alreadyLoggedSet(claimed, [], '2026-12-29', 'Hack Squat', 1)).toBe(false);
  });

  it('treats a snapshot set as logged even when it was not claimed locally', () => {
    const docs = [{ setIndex: 1 }];
    expect(alreadyLoggedSet(new Set(), docs, '2026-12-29', 'Hack Squat', 1)).toBe(true);
  });
});

describe('mergePendingWorkouts', () => {
  it('keeps a local set that the snapshot has not returned yet', () => {
    const snapshot = [{ id: 'server', exercise: 'Hack Squat', setIndex: 0, timestamp: ts('2026-12-29') }];
    const pending = [{ id: 'local-1', pending: true, exercise: 'Hack Squat', setIndex: 1, timestamp: ts('2026-12-29') }];
    const merged = mergePendingWorkouts(snapshot, pending, (w) => '2026-12-29');
    expect(merged.map((w) => w.id)).toEqual(['local-1', 'server']);
  });

  it('drops the local set once the snapshot has the same day, lift and set', () => {
    const snapshot = [{ id: 'server', exercise: 'Hack Squat', setIndex: 1, timestamp: ts('2026-12-29') }];
    const pending = [{ id: 'local-1', pending: true, exercise: 'Hack Squat', setIndex: 1, timestamp: ts('2026-12-29') }];
    expect(mergePendingWorkouts(snapshot, pending, (w) => '2026-12-29').map((w) => w.id)).toEqual(['server']);
  });
});

describe('logsLabel', () => {
  it('uses singular for one log', () => {
    expect(logsLabel(1)).toBe('1 log');
    expect(logsLabel(3)).toBe('3 logs');
  });
});

describe('historyMatches', () => {
  const items = [
    { type: 'workout', exercise: 'Hack Squat', timestamp: ts('2026-11-24') },
    { type: 'workout', exercise: 'Bench Press', timestamp: ts('2026-12-07') },
    { type: 'bodyweight', weight: 79.4, timestamp: ts('2026-12-07') },
  ];

  it('finds a lift by name, ignoring case', () => {
    expect(historyMatches(items, 'hack').map((i) => i.exercise)).toEqual(['Hack Squat']);
  });

  it('finds a session by date text', () => {
    expect(historyMatches(items, '2026-12-07')).toHaveLength(2);
  });

  it('returns everything when the search is empty', () => {
    expect(historyMatches(items, '  ')).toHaveLength(3);
  });
});

describe('sessionsInLastWeeks', () => {
  it('counts unique training days in the last four Monday-start weeks, including this week', () => {
    const workouts = [
      { timestamp: ts('2026-12-28') },
      { timestamp: ts('2026-12-29') },
      { timestamp: ts('2026-12-29') },
      { timestamp: ts('2026-12-07') },
      { timestamp: ts('2026-11-30') },
    ];
    expect(sessionsInLastWeeks(workouts, '2026-12-29', 4)).toBe(3);
  });
});

describe('overviewWorkouts', () => {
  it('keeps loaded lifts and drops cardio minutes from the overview chart', () => {
    const workouts = [
      { exercise: 'Hack Squat', weight: 65 },
      { exercise: 'Running', weight: 25 },
      { exercise: 'Incline Walk', weight: 30 },
    ];
    expect(overviewWorkouts(workouts).map((w) => w.exercise)).toEqual(['Hack Squat']);
  });
});

describe('latestBodyWeight', () => {
  it('picks the newest entry even when the cache is oldest first', () => {
    const entries = [
      { weight: 80.2, timestamp: ts('2026-12-08') },
      { weight: 79.4, timestamp: ts('2026-12-26') },
    ];
    expect(latestBodyWeight(entries)?.weight).toBe(79.4);
  });
});

describe('nextMobilityIndex', () => {
  it('moves to the next exercise and stops at the end', () => {
    expect(nextMobilityIndex(0, 18)).toBe(1);
    expect(nextMobilityIndex(17, 18)).toBe(null);
  });
});
