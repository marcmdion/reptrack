import { updateChartData, updateInsightsSummary } from './features/chart.js';
import { updateExerciseDropdown } from './features/exercises.js';
import { renderHistory, renderSessionLogs } from './features/history.js';
import { showRestCompleteFlash } from './features/navigation.js';
import { primePlan } from './features/plan.js';
import { updateRecentExerciseChips } from './features/recent-exercises.js';
import { orderedDefaults } from './lib/constants.js';
import { PROGRAM_ID, defaultStartDateId } from './lib/program.js';
import { state } from './lib/state.js';
import { getLocalDateId } from './lib/utils.js';

function ts(dateId, minutes = 0) {
  const [y, m, d] = dateId.split('-').map(Number);
  return { toDate: () => new Date(y, m - 1, d, 12, minutes) };
}

function logged(dateId, exercise, extra) {
  return {
    id: `${dateId}-${exercise}-${extra.setIndex ?? 0}`,
    type: 'workout',
    program: PROGRAM_ID,
    exercise,
    timestamp: ts(dateId, extra.setIndex || 0),
    ...extra,
  };
}

/** Dev-only mock screen. Never writes to Firestore. */
export function bootPreview() {
  const today = getLocalDateId();
  document.getElementById('auth-screen')?.classList.add('hidden');
  document.getElementById('user-info')?.classList.remove('hidden');
  const dateInput = document.getElementById('input-date');
  if (dateInput) dateInput.value = today;

  const ago = (days) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return getLocalDateId(date);
  };
  state.currentUser = { uid: 'preview' };
  state.bodyweightCache = [];
  state.sessionsCache = { '2026-11-18': 'Easy spin' };
  state.workoutsCache = [
    ...[0, 1, 2].map((setIndex) => logged(ago(35), 'Hack Squat', {
      weight: 65, reps: 10, setIndex, programDay: 'lowerA', targetReps: 10, targetSets: 3,
    })),
    logged('2026-12-07', 'Bench Press', {
      weight: 40, reps: 10, setIndex: 0, programDay: 'upperA', targetReps: 10, targetSets: 3,
    }),
    {
      id: 'extra-omni',
      type: 'workout',
      exercise: 'Omni Row',
      weight: 30,
      reps: 10,
      setCount: 1,
      timestamp: ts('2026-12-06'),
    },
    {
      id: 'manual-run',
      type: 'workout',
      exercise: 'Running',
      weight: 25,
      reps: 1,
      setCount: 1,
      timestamp: ts('2026-11-20'),
    },
    {
      id: 'spin',
      type: 'workout',
      exercise: 'Intervals (Bike/Rower)',
      weight: 20,
      reps: 0,
      setCount: 1,
      timestamp: ts('2026-11-18'),
    },
  ];

  state.availableExercises = [...new Set([...orderedDefaults, ...state.workoutsCache.map((w) => w.exercise)])];
  updateExerciseDropdown();
  updateRecentExerciseChips();
  primePlan(defaultStartDateId(today));
  renderSessionLogs(state.workoutsCache);
  state.bodyweightCache = [
    { id: 'bw-3', type: 'bodyweight', weight: 79.4, timestamp: ts(ago(3)) },
    { id: 'bw-2', type: 'bodyweight', weight: 79.6, timestamp: ts(ago(10)) },
    { id: 'bw-1', type: 'bodyweight', weight: 80.2, timestamp: ts(ago(21)) },
  ];
  renderHistory([...state.workoutsCache, ...state.bodyweightCache]);
  updateChartData(state.workoutsCache);
  updateInsightsSummary();

  const mode = new URLSearchParams(location.search).get('preview');
  if (mode === 'done') showRestCompleteFlash();
}
