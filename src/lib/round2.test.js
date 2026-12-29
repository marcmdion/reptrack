import { describe, expect, it } from 'vitest';
import { alreadyLoggedSet, ignoreRepeatTap, loggedSetLine, logsLabel, mergePendingWorkouts, setLogKey } from './planView.js';
import { historyMatches, latestBodyWeight, sessionsInLastWeeks } from './insightsView.js';
import { overviewChartItems, overviewWorkouts } from './chartView.js';
import { mobilityStartIndex, nextMobilityIndex } from './mobilityView.js';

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

  it('finds a body-weight row by the weight shown on History', () => {
    expect(historyMatches(items, '79.4')).toEqual([items[2]]);
    expect(historyMatches(items, '79.4kg')).toEqual([items[2]]);
  });

  it('finds a session by the date shown on History', () => {
    const shown = new Date(2026, 10, 24).toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    expect(historyMatches(items, shown).map((i) => i.exercise)).toEqual(['Hack Squat']);
    expect(historyMatches(items, 'Nov 24').map((i) => i.exercise)).toEqual(['Hack Squat']);
  });

  it('finds a session by its name or program day', () => {
    const named = historyMatches(items, 'lower a', {
      sessionName: () => '',
      programLabel: (item) => (item.exercise === 'Hack Squat' ? 'Lower A' : ''),
    });
    expect(named.map((i) => i.exercise)).toEqual(['Hack Squat']);
    const renamed = historyMatches(items, 'legs', {
      sessionName: (dateId) => (dateId === '2026-11-24' ? 'Legs' : ''),
      programLabel: () => '',
    });
    expect(renamed.map((i) => i.exercise)).toEqual(['Hack Squat']);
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

  it('does not put body-weight dates on the Overview chart', () => {
    const workouts = [{ exercise: 'Hack Squat', weight: 65, timestamp: ts('2026-11-24') }];
    const bodyweight = [{ type: 'bodyweight', weight: 79.4, timestamp: ts('2026-12-26') }];
    expect(overviewChartItems(workouts, bodyweight).map((item) => item.exercise)).toEqual(['Hack Squat']);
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

describe('ignoreRepeatTap', () => {
  it('ignores a second tap on the set that was just logged', () => {
    expect(ignoreRepeatTap(1000, 1400)).toBe(true);
    expect(ignoreRepeatTap(1000, 1800)).toBe(false);
    expect(ignoreRepeatTap(null, 1400)).toBe(false);
  });
});

describe('loggedSetLine', () => {
  it('shows the loads and reps from a finished lift', () => {
    expect(loggedSetLine([{ weight: 70, reps: 10 }, { weight: 70, reps: 10 }, { weight: 70, reps: 9 }])).toBe(
      '70kg × 10 · 10 · 9',
    );
  });
});

describe('mobilityStartIndex', () => {
  it('keeps the current exercise when the hold length changes mid-routine', () => {
    expect(mobilityStartIndex(true, 4)).toBe(4);
    expect(mobilityStartIndex(false, 4)).toBe(0);
  });
});
