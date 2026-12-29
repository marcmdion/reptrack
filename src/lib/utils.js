import { normalizeExerciseName } from './exerciseNames.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getLocalDateId(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
}

/** Wall-clock seconds left until endsAtMs (0 once elapsed). */
export function timerRemainingSeconds(endsAtMs, nowMs = Date.now()) {
  return Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000));
}

export function workoutMatchesDateId(workout, dateId) {
  if (!workout?.timestamp || !dateId) return false;
  return getLocalDateId(workout.timestamp.toDate()) === dateId;
}

function entryTime(entry) {
  const stamp = entry?.timestamp;
  if (!stamp) return 0;
  const date = typeof stamp.toDate === 'function' ? stamp.toDate() : stamp;
  const ms = date instanceof Date ? date.getTime() : Number(date);
  return Number.isFinite(ms) ? ms : 0;
}

/** Newest workout or body-weight row on a local calendar day. */
export function latestEntryOnDate(entries, dateId) {
  let best = null;
  for (const entry of entries || []) {
    if (!workoutMatchesDateId(entry, dateId)) continue;
    if (!best || entryTime(entry) >= entryTime(best)) best = entry;
  }
  return best;
}

/**
 * If the date picker was still on "today" and the local day has changed,
 * follow the new day. A date the user picked on purpose stays put.
 */
export function rolledLogDateId(selectedId, previousTodayId, todayId) {
  if (selectedId === previousTodayId && todayId !== previousTodayId) return todayId;
  return selectedId;
}

export function firestoreListenErrorMessage(error) {
  const text = String(error?.message || error || '');
  if (/another tab is open/i.test(text)) {
    return 'Close other RepTrack tabs, then reload.';
  }
  return 'Could not load workouts. Check connection and try again.';
}

// Merge program sets (one doc per set) into one entry per exercise per day, kept at the first set's position
export function groupProgramSets(items) {
  const out = [];
  const groups = {};
  items.forEach((item) => {
    if (item.type !== 'workout' || !item.program || item.setIndex == null || !item.timestamp) {
      out.push(item);
      return;
    }
    const exercise = normalizeExerciseName(item.exercise);
    const key = `${getLocalDateId(item.timestamp.toDate())}|${exercise}`;
    if (!groups[key]) {
      groups[key] = { type: 'set-group', key, exercise, sets: [] };
      out.push(groups[key]);
    }
    groups[key].sets.push(item);
  });
  Object.values(groups).forEach((g) => g.sets.sort((a, b) => a.setIndex - b.setIndex));
  return out;
}

export function setButtonLoading(button, isLoading, loadingText = 'Saving...') {
  if (!button) return;
  if (isLoading) {
    if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="inline-block w-4 h-4 border-2 border-bg/20 border-t-bg rounded-full animate-spin mr-2 align-middle"></span>${loadingText}`;
  } else {
    button.disabled = false;
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
  }
}

export function showToast(msg, isError = false, action) {
  const host = document.getElementById('toast-root');
  const div = document.createElement('div');
  div.className = `${host ? 'relative' : 'fixed left-1/2 -translate-x-1/2 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))]'} pointer-events-auto min-h-11 px-4 rounded-full text-sm font-bold shadow-2xl z-[100] animate-fade-in flex items-center ${isError ? 'bg-red-500 text-white' : 'bg-accent text-on-accent'}`;
  const message = document.createElement('span');
  message.setAttribute('role', isError ? 'alert' : 'status');
  message.textContent = msg;
  div.append(message);
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ml-2 min-h-11 min-w-11 px-4 text-sm font-bold underline';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      dismiss();
      action.run();
    });
    div.classList.add('whitespace-nowrap');
    div.append(button);
  }
  const root = host || document.body;
  if (host) host.replaceChildren();
  root.appendChild(div);
  const timeout = setTimeout(() => {
    if (action) {
      dismiss();
      return;
    }
    div.style.opacity = '0';
    div.style.transition = 'opacity 0.3s ease';
    setTimeout(() => div.remove(), 300);
  }, action ? 8000 : 3000);

  function dismiss() {
    clearTimeout(timeout);
    div.remove();
  }
  return dismiss;
}

// Legacy inline handlers referenced window.showToast
if (typeof window !== 'undefined') {
  window.showToast = showToast;
}
