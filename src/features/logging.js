import { cardioExercises } from '../lib/constants.js';
import { state } from '../lib/state.js';
import { normalizeExerciseName, workoutsForExercise } from '../lib/exerciseNames.js';
import { addUserDoc } from '../lib/writes.js';
import { isPreviewSession } from '../lib/previewMode.js';
import { lastExtraLog } from '../lib/planView.js';
import { getLocalDateId, rolledLogDateId, setButtonLoading, showToast } from '../lib/utils.js';

function syncDateWarningBanner() {
  const dateInput = document.getElementById('input-date');
  const banner = document.getElementById('date-warning-banner');
  const bannerText = document.getElementById('date-warning-text');
  if (!dateInput || !banner || !bannerText) return;

  const todayId = getLocalDateId();
  const selectedId = dateInput.value;

  if (!selectedId || selectedId === todayId) {
    banner.classList.add('hidden');
    return;
  }

  const [y, m, d] = selectedId.split('-').map(Number);
  const selectedDate = new Date(y, m - 1, d);
  const formatted = selectedDate.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const isPast = selectedId < todayId;
  bannerText.textContent = isPast
    ? `Logging to a past date: ${formatted}`
    : `Logging to a future date: ${formatted}`;
  banner.classList.remove('hidden');
}

export function initLogging() {
  const repSelect = document.getElementById('input-reps');
  for (let i = 1; i <= 30; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = i;
    if (i === 10) opt.selected = true;
    repSelect.appendChild(opt);
  }

  const exerciseDropdown = document.getElementById('input-exercise');
  exerciseDropdown.addEventListener('change', (e) => {
    const selectedExercise = e.target.value;
    if (!selectedExercise) return;

    const isCardio = cardioExercises.includes(selectedExercise);
    const containerSets = document.getElementById('container-sets');
    const containerWeight = document.getElementById('container-weight');
    const containerReps = document.getElementById('container-reps');
    const labelWeight = document.getElementById('label-weight');
    const bwHint = document.getElementById('bw-hint');

    if (isCardio) {
      containerSets.style.display = 'none';
      containerReps.style.display = 'none';
      containerWeight.classList.replace('col-span-1', 'col-span-3');
      labelWeight.textContent = 'Minutes';
      document.getElementById('input-weight').placeholder = 'e.g. 30';
      document.getElementById('input-reps').removeAttribute('required');
      bwHint?.classList.add('hidden');
    } else {
      containerSets.style.display = 'block';
      containerReps.style.display = 'block';
      containerWeight.classList.replace('col-span-3', 'col-span-1');
      labelWeight.textContent = 'Load (kg/BW)';
      document.getElementById('input-weight').placeholder = 'kg / BW';
      document.getElementById('input-reps').setAttribute('required', 'true');
      bwHint?.classList.remove('hidden');
    }

    const lastLog = workoutsForExercise(state.workoutsCache, selectedExercise)[0];
    if (lastLog) {
      if (!isCardio) {
        document.getElementById('input-set-count').value = lastLog.setCount || 1;
        document.getElementById('input-reps').value = lastLog.reps || '';
      }
      document.getElementById('input-weight').value = lastLog.weight;
    } else {
      if (!isCardio) {
        document.getElementById('input-set-count').value = 1;
        document.getElementById('input-reps').value = '10';
      }
      document.getElementById('input-weight').value = '';
    }

    const adviceEl = document.getElementById('log-advice-1rm');
    const exWorkouts = workoutsForExercise(state.workoutsCache, selectedExercise);

    if (isCardio) adviceEl.textContent = '';
    else {
      let best1RM = 0;
      exWorkouts.forEach((w) => {
        if (w.weight !== 'BW' && !isNaN(parseFloat(w.weight))) {
          const est = parseFloat(w.weight) * (1 + w.reps / 30);
          if (est > best1RM) best1RM = est;
        }
      });
      adviceEl.textContent = best1RM > 0 ? `~1RM: ${Math.round(best1RM)} kg` : '';
    }

    const recentHistoryEl = document.getElementById('log-recent-history');
    recentHistoryEl.innerHTML = '';
    exWorkouts.slice(0, 3).forEach((item) => {
      const dateObj = item.timestamp ? item.timestamp.toDate() : new Date();
      const dFmt = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
      const line = document.createElement('div');
      line.className = 'text-xs text-subtle font-mono tracking-wide';
      if (cardioExercises.includes(item.exercise)) line.textContent = `${dFmt} — ${item.weight} mins`;
      else
        line.textContent = `${dFmt} — ${item.setCount || 1} ${(item.setCount || 1) === 1 ? 'set' : 'sets'} of ${item.weight === 'BW' ? 'BW' : `${item.weight}kg`} × ${item.reps}`;
      recentHistoryEl.appendChild(line);
    });
  });

  document.getElementById('input-weight').addEventListener('blur', (e) => {
    const val = e.target.value.trim().toUpperCase();
    if (val === 'BW') {
      e.target.value = 'BW';
      return;
    }
    if (val && !isNaN(val)) e.target.value = parseFloat(val).toFixed(1);
  });

  document.getElementById('bw-chip')?.addEventListener('click', () => {
    const weightInput = document.getElementById('input-weight');
    weightInput.value = 'BW';
    weightInput.focus();
  });

  const dateInput = document.getElementById('input-date');
  if (dateInput && !dateInput.value) dateInput.value = getLocalDateId();
  dateInput?.addEventListener('change', syncDateWarningBanner);
  syncDateWarningBanner();

  let seenTodayId = getLocalDateId();
  const rollIfNewDay = () => {
    if (!dateInput) return;
    const todayId = getLocalDateId();
    const next = rolledLogDateId(dateInput.value, seenTodayId, todayId);
    seenTodayId = todayId;
    if (next !== dateInput.value) {
      dateInput.value = next;
      dateInput.dispatchEvent(new Event('change'));
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') rollIfNewDay();
  });
  window.addEventListener('pageshow', rollIfNewDay);

  const submitBtn = document.getElementById('log-submit-btn');
  let savingLog = false;

  document.getElementById('log-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.currentUser || savingLog) return;
    savingLog = true;
    const exercise = normalizeExerciseName(document.getElementById('input-exercise').value);
    const weight = document.getElementById('input-weight').value;
    const reps = document.getElementById('input-reps').value;
    const numSets = document.getElementById('input-set-count').value;

    if (!exercise) {
      showToast('Select an exercise', true);
      savingLog = false;
      return;
    }

    const isCardio = cardioExercises.includes(exercise);
    let formattedWeight =
      weight.trim().toUpperCase() === 'BW' && !isCardio ? 'BW' : parseFloat(parseFloat(weight).toFixed(1));

    if (formattedWeight !== 'BW' && isNaN(formattedWeight)) {
      showToast(isCardio ? 'Enter valid minutes' : 'Invalid weight', true);
      savingLog = false;
      return;
    }
    document.getElementById('input-weight').value = formattedWeight === 'BW' ? 'BW' : formattedWeight.toFixed(1);

    setButtonLoading(submitBtn, true, 'Saving...');

    try {
      const dateInputEl = document.getElementById('input-date');
      const [y, m, d] = dateInputEl.value.split('-').map(Number);
      const logDate = new Date(y, m - 1, d, 12, 0, 0);

      await addUserDoc('workouts', {
        exercise,
        weight: formattedWeight,
        reps: isCardio ? 0 : parseInt(reps),
        setCount: isCardio ? 1 : parseInt(numSets),
        timestamp: logDate,
        dateStr: logDate.toLocaleDateString(),
      });
      if (isPreviewSession()) {
        const { renderSessionLogs, renderHistory } = await import('./history.js');
        const { renderPlan } = await import('./plan.js');
        renderSessionLogs(state.workoutsCache);
        renderHistory([...state.workoutsCache, ...state.bodyweightCache]);
        renderPlan();
      }

      const toastMsg = isCardio
        ? `Logged: ${exercise} (${formattedWeight} mins)`
        : `Logged: ${exercise} (${numSets > 1 ? `${numSets} Sets` : 'Set'} - ${formattedWeight === 'BW' ? 'BW' : `${formattedWeight}kg`} x ${reps})`;
      showToast(
        toastMsg +
          (dateInputEl.value === getLocalDateId() ? '' : ` on ${logDate.toLocaleDateString()}`),
      );

      document.getElementById('input-exercise').dispatchEvent(new Event('change'));
    } catch {
      showToast('Error saving workout', true);
    } finally {
      savingLog = false;
      setButtonLoading(submitBtn, false);
    }
  });
}
