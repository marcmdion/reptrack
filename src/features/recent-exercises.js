import { exerciseNameKey, normalizeExerciseName } from '../lib/exerciseNames.js';
import { lastExtraLog } from '../lib/planView.js';
import { state } from '../lib/state.js';
import { addUserDoc, deleteUserDoc } from '../lib/writes.js';
import { isPreviewSession } from '../lib/previewMode.js';
import { getLocalDateId, showToast } from '../lib/utils.js';
import { cardioExercises } from '../lib/constants.js';
import { PROGRAM_ID } from '../lib/program.js';

const MAX_CHIPS = 6;
let loggingChip = false;

export function updateRecentExerciseChips() {
  const container = document.getElementById('recent-exercise-chips');
  if (!container) return;

  const seen = new Set();
  const recent = [];
  for (const workout of state.workoutsCache) {
    const name = normalizeExerciseName(workout.exercise);
    if (!name) continue;
    const key = exerciseNameKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    recent.push(name);
    if (recent.length >= MAX_CHIPS) break;
  }

  if (recent.length === 0) {
    container.innerHTML = '';
    container.classList.add('hidden');
    return;
  }

  container.classList.remove('hidden');
  container.innerHTML = '';
  const label = document.createElement('span');
  label.className = 'text-xs text-muted uppercase tracking-widest mr-1';
  label.textContent = 'Recent';
  container.appendChild(label);

  recent.forEach((name) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className =
      'min-h-11 text-xs font-semibold px-3 rounded-full bg-input text-fg3 hover:text-fg hover:bg-line border border-raised transition';
    const last = lastExtraLog(state.workoutsCache, name);
    const lastRow = state.workoutsCache.find((workout) => workout.exercise === name);
    const canRepeat = last && !cardioExercises.includes(name) && lastRow?.program !== PROGRAM_ID;
    chip.textContent = canRepeat
      ? `${name} · ${last.weight === 'BW' ? 'BW' : `${last.weight}kg`} × ${last.reps}`
      : name;
    if (canRepeat) chip.setAttribute('aria-label', `Log ${name} again`);
    chip.addEventListener('click', () => {
      const dropdown = document.getElementById('input-exercise');
      if (dropdown && [...dropdown.options].some((o) => o.value === name)) {
        dropdown.value = name;
        dropdown.dispatchEvent(new Event('change'));
      }
      if (!canRepeat || !state.currentUser || loggingChip) return;
      loggingChip = true;
      const dateInput = document.getElementById('input-date');
      const [y, m, d] = (dateInput?.value || getLocalDateId()).split('-').map(Number);
      const timestamp = new Date(y, m - 1, d, 12, 0, 0);
      void addUserDoc('workouts', {
        exercise: name,
        weight: last.weight,
        reps: last.reps,
        setCount: last.setCount,
        timestamp,
        dateStr: timestamp.toLocaleDateString(),
      }).then(async (ref) => {
        if (isPreviewSession()) {
          const { renderSessionLogs, renderHistory } = await import('./history.js');
          const { renderPlan } = await import('./plan.js');
          renderSessionLogs(state.workoutsCache);
          renderHistory([...state.workoutsCache, ...state.bodyweightCache]);
          renderPlan();
          updateRecentExerciseChips();
        }
        showToast(`Logged ${name}`, false, {
          label: 'Undo',
          run: () => {
            void deleteUserDoc('workouts', ref.id).then(async () => {
              if (!isPreviewSession()) return;
              const { renderSessionLogs, renderHistory } = await import('./history.js');
              renderSessionLogs(state.workoutsCache);
              renderHistory([...state.workoutsCache, ...state.bodyweightCache]);
              updateRecentExerciseChips();
            });
          },
        });
      }).finally(() => {
        loggingChip = false;
      });
    });
    container.appendChild(chip);
  });
}
