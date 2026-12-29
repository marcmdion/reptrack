import {
  collection,
  onSnapshot,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '../lib/firestore.js';
import { state } from '../lib/state.js';
import { deleteUserDoc } from '../lib/writes.js';
import { firestoreListenErrorMessage, getLocalDateId, showToast } from '../lib/utils.js';
import { historyMatches } from '../lib/insightsView.js';
import { programDays } from '../lib/program.js';
import { mergePendingWorkouts } from '../lib/planView.js';
import { insightsSummary, latestBodyWeight, sessionDaysThisWeek, sessionsInLastWeeks } from '../lib/insightsView.js';

function paintInsightsSummary() {
  const el = document.getElementById('insights-summary');
  if (!el) return;
  const todayId = getLocalDateId();
  el.textContent = insightsSummary({
    sessionCount: sessionDaysThisWeek(state.workoutsCache, todayId),
    recentCount: sessionsInLastWeeks(state.workoutsCache, todayId, 4),
    lastBodyWeight: latestBodyWeight(state.bodyweightCache)?.weight ?? null,
  });
}

async function refreshInsights() {
  paintInsightsSummary();
  state.allWorkoutsCache = state.workoutsCache;
  if (!state.chartModule) return;
  const chart = await import('./chart.js');
  chart.updateChartData(state.workoutsCache);
}
import { renderHistory, renderSessionLogs } from './history.js';
import { saveSessionName, syncSessionNameInput, getSelectedLogDateId } from './sessions.js';
import { updateRecentExerciseChips } from './recent-exercises.js';
import { renderPlan } from './plan.js';
import { fetchBodyWeightStatus } from './bodyweight.js';

function onListenError(error) {
  const message = firestoreListenErrorMessage(error);
  showToast(message, true);
  const history = document.getElementById('history-list');
  if (history && /loading-spinner/.test(history.innerHTML)) {
    history.innerHTML = `<div class="text-center text-subtle mt-10 text-sm">${message}</div>`;
  }
}

export function setupRealtimeListeners() {
  if (!state.currentUser) return;
  state.unsubscribes.forEach((unsub) => unsub());
  state.unsubscribes = [];

  state.unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', state.currentUser.uid, 'workouts'), orderBy('timestamp', 'desc')),
      (snapshot) => {
        const snapshotDocs = snapshot.docs.map((d) => ({ id: d.id, type: 'workout', ...d.data() }));
        state.workoutsCache = mergePendingWorkouts(
          snapshotDocs,
          state.workoutsCache,
          (w) => (w.timestamp ? getLocalDateId(w.timestamp.toDate()) : null),
        );
        refreshHistoryView();
        renderSessionLogs(state.workoutsCache);
        renderPlan();
        updateRecentExerciseChips();
        void refreshInsights();
        if (document.getElementById('input-exercise').value)
          document.getElementById('input-exercise').dispatchEvent(new Event('change'));
      },
      onListenError,
    ),
  );

  state.unsubscribes.push(
    onSnapshot(
      query(collection(db, 'users', state.currentUser.uid, 'bodyweight'), orderBy('timestamp', 'desc')),
      (snapshot) => {
        state.bodyweightCache = snapshot.docs.map((d) => ({ id: d.id, type: 'bodyweight', ...d.data() }));
        refreshHistoryView();
        fetchBodyWeightStatus();
        void refreshInsights();
      },
      onListenError,
    ),
  );

  state.unsubscribes.push(
    onSnapshot(collection(db, 'users', state.currentUser.uid, 'sessions'), (snapshot) => {
      state.sessionsCache = {};
      snapshot.forEach((d) => {
        state.sessionsCache[d.id] = d.data().name;
      });
      syncSessionNameInput();
      refreshHistoryView();
      renderPlan();
    }, onListenError),
  );
}

export function refreshHistoryView() {
  const combined = [...state.workoutsCache, ...state.bodyweightCache].sort(
    (a, b) => (b.timestamp?.toDate() || new Date()) - (a.timestamp?.toDate() || new Date()),
  );
  const query = document.getElementById('history-search')?.value || '';
  renderHistory(
    historyMatches(combined, query, {
      sessionName: (dateId) => state.sessionsCache[dateId] || '',
      programLabel: (item) => programDays[item?.programDay]?.label || '',
    }),
  );
}

export async function deleteLog(id, collectionName) {
  try {
    await deleteUserDoc(collectionName, id);
    showToast('Deleted');
  } catch {
    showToast('Error', true);
  }
}

export function initHistorySearch() {
  document.getElementById('history-search')?.addEventListener('input', () => refreshHistoryView());
}

export function initSessionNameListener() {
  const input = document.getElementById('today-session-name');
  const dateInput = document.getElementById('input-date');

  const persist = async () => {
    if (!state.currentUser) return;
    try {
      await saveSessionName(getSelectedLogDateId(), input.value);
    } catch {
      showToast('Error saving session name', true);
    }
  };

  input.addEventListener('change', persist);
  input.addEventListener('blur', persist);
  dateInput?.addEventListener('change', () => {
    syncSessionNameInput();
    renderSessionLogs(state.workoutsCache);
  });
}
