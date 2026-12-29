import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { state } from '../lib/state.js';
import { firestoreListenErrorMessage, showToast } from '../lib/utils.js';
import { updateChartData, updateInsightsSummary } from './chart.js';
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
        state.workoutsCache = snapshot.docs.map((d) => ({ id: d.id, type: 'workout', ...d.data() }));
        refreshHistoryView();
        renderSessionLogs(state.workoutsCache);
        renderPlan();
        updateRecentExerciseChips();
        updateChartData(state.workoutsCache);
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
        updateInsightsSummary();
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
  renderHistory(combined);
}

export async function deleteLog(id, collectionName) {
  try {
    await deleteDoc(doc(db, 'users', state.currentUser.uid, collectionName, id));
    showToast('Deleted');
  } catch {
    showToast('Error', true);
  }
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
