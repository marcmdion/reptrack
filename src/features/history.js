import { cardioExercises } from '../lib/constants.js';
import { state } from '../lib/state.js';
import { programDays } from '../lib/program.js';
import { sessionHeading } from '../lib/sessionHeading.js';
import { logsLabel } from '../lib/planView.js';
import { historyMatches } from '../lib/insightsView.js';
import { isPreviewSession } from '../lib/previewMode.js';
import { updateUserDoc } from '../lib/writes.js';
import { escapeHtml, getLocalDateId, groupProgramSets, showToast } from '../lib/utils.js';
import { confirmDialog } from '../lib/confirm.js';
import { deleteLog, refreshHistoryView } from './listeners.js';
import { getSelectedLogDateId, saveSessionName } from './sessions.js';

export function attachEditListeners(el, item, isTodayView = false) {
  el.querySelector('.edit-log-btn').addEventListener('click', () => {
    const isCardio = cardioExercises.includes(item.exercise);
    const wDisplay = item.weight === 'BW' ? 'BW' : item.weight;

    if (item.type === 'workout') {
      const safeId = escapeHtml(item.id);
      el.innerHTML = `
        <div class="flex flex-col gap-3 w-full animate-fade-in py-1">
          <div class="font-semibold text-accent text-sm">${escapeHtml(item.exercise)}</div>
          ${
            isCardio
              ? `
            <div class="flex items-center gap-2">
              <input type="number" id="edit-mins-${safeId}" value="${escapeHtml(item.weight)}" inputmode="decimal" class="w-full min-h-11 bg-input text-fg p-3 rounded-xl focus:outline-none focus:ring-1 focus:ring-ring" placeholder="Minutes">
            </div>
          `
              : `
            <div class="flex items-center gap-2">
              <div class="flex-1">
                <label class="text-xs text-subtle uppercase px-1">Sets</label>
                <input type="number" id="edit-sets-${safeId}" value="${escapeHtml(item.setCount || 1)}" inputmode="numeric" class="w-full min-h-11 bg-input text-fg p-2.5 rounded-xl text-center focus:outline-none focus:ring-1 focus:ring-ring">
              </div>
              <div class="flex-1">
                <label class="text-xs text-subtle uppercase px-1">Load</label>
                <input type="text" id="edit-weight-${safeId}" value="${escapeHtml(wDisplay)}" inputmode="decimal" class="w-full min-h-11 bg-input text-fg p-2.5 rounded-xl text-center focus:outline-none focus:ring-1 focus:ring-ring">
              </div>
              <div class="flex-1">
                <label class="text-xs text-subtle uppercase px-1">Reps</label>
                <input type="number" id="edit-reps-${safeId}" value="${escapeHtml(item.reps)}" inputmode="numeric" class="w-full min-h-11 bg-input text-fg p-2.5 rounded-xl text-center focus:outline-none focus:ring-1 focus:ring-ring">
              </div>
            </div>
          `
          }
          <div class="flex justify-between items-center mt-1 pt-2">
            <button class="delete-btn min-h-11 text-red-500/80 hover:text-red-500 text-xs font-bold px-2 py-1 transition"><i class="fa-solid fa-trash-can mr-1"></i> Delete</button>
            <div class="flex gap-2">
              <button class="cancel-btn min-h-11 text-muted text-xs font-bold px-3 py-2 rounded-lg hover:bg-input transition">Cancel</button>
              <button class="save-btn min-h-11 bg-accent text-on-accent text-xs font-bold px-4 py-2 rounded-lg shadow-lg hover:opacity-90 transition">Save</button>
            </div>
          </div>
        </div>
      `;
    } else if (item.type === 'bodyweight') {
      const safeId = escapeHtml(item.id);
      el.innerHTML = `
        <div class="flex flex-col gap-3 w-full animate-fade-in py-1">
          <div class="flex items-center gap-2 text-accent"><i class="fa-solid fa-weight-scale text-xs"></i><span class="font-semibold text-sm">Body Weight</span></div>
          <input type="number" id="edit-bw-${safeId}" value="${escapeHtml(item.weight)}" step="0.1" inputmode="decimal" class="w-full min-h-11 bg-input text-fg p-3 rounded-xl focus:outline-none focus:ring-1 focus:ring-ring" placeholder="kg">
          <div class="flex justify-between items-center mt-1 pt-2">
            <button class="delete-btn min-h-11 text-red-500/80 hover:text-red-500 text-xs font-bold px-2 py-1 transition"><i class="fa-solid fa-trash-can mr-1"></i> Delete</button>
            <div class="flex gap-2">
              <button class="cancel-btn min-h-11 text-muted text-xs font-bold px-3 py-2 rounded-lg hover:bg-input transition">Cancel</button>
              <button class="save-btn min-h-11 bg-accent text-on-accent text-xs font-bold px-4 py-2 rounded-lg shadow-lg hover:opacity-90 transition">Save</button>
            </div>
          </div>
        </div>
      `;
    }

    el.querySelector('.cancel-btn').addEventListener('click', () => {
      if (isTodayView) renderSessionLogs(state.workoutsCache);
      else refreshHistoryView();
    });

    el.querySelector('.delete-btn').addEventListener('click', async () => {
      const label =
        item.type === 'workout'
          ? item.exercise
          : 'this body weight entry';
      const confirmed = await confirmDialog({
        title: 'Delete log?',
        message: `Delete ${label}? This cannot be undone.`,
        confirmLabel: 'Delete',
        danger: true,
      });
      if (!confirmed) return;
      deleteLog(item.id, item.type === 'workout' ? 'workouts' : 'bodyweight');
    });

    el.querySelector('.save-btn').addEventListener('click', async () => {
      try {
        let updateData = {};
        if (item.type === 'bodyweight') {
          const w = parseFloat(document.getElementById(`edit-bw-${item.id}`).value);
          if (isNaN(w) || w < 0) throw new Error();
          updateData = { weight: parseFloat(w.toFixed(1)) };
        } else if (isCardio) {
          const m = parseFloat(document.getElementById(`edit-mins-${item.id}`).value);
          if (isNaN(m) || m < 0) throw new Error();
          updateData = { weight: parseFloat(m.toFixed(1)) };
        } else {
          const s = parseInt(document.getElementById(`edit-sets-${item.id}`).value);
          const r = parseInt(document.getElementById(`edit-reps-${item.id}`).value);
          const wRaw = document.getElementById(`edit-weight-${item.id}`).value.trim().toUpperCase();
          const w = wRaw === 'BW' ? 'BW' : parseFloat(parseFloat(wRaw).toFixed(1));

          if (isNaN(s) || s < 1 || isNaN(r) || r < 0 || (w !== 'BW' && (isNaN(w) || w < 0))) throw new Error();
          updateData = { setCount: s, reps: r, weight: w };
        }

        await updateUserDoc(item.type === 'workout' ? 'workouts' : 'bodyweight', item.id, updateData);
        if (isPreviewSession()) {
          if (isTodayView) renderSessionLogs(state.workoutsCache);
          else refreshHistoryView();
        }
        showToast('Updated successfully');
      } catch {
        showToast('Invalid values', true);
      }
    });
  });
}

function buildHistoryRow(item) {
  const el = document.createElement('div');
  el.className =
    'flex justify-between items-center py-3 border-b border-line-soft last:border-0 group transition-colors';
  if (item.type === 'workout') {
    const isCardio = cardioExercises.includes(item.exercise);
    const wDisplay = item.weight === 'BW' ? 'BW' : `${item.weight}kg`;
    el.innerHTML = `
      <div class="flex-1">
        <div class="font-semibold text-fg2 text-sm">${escapeHtml(item.exercise)} <span class="text-xs text-subtle font-normal ml-1">${item.setCount > 1 ? escapeHtml(`${item.setCount} SETS`) : ''}</span></div>
        <div class="text-xs text-subtle mt-0.5">${isCardio ? `${escapeHtml(item.weight)} mins` : `${escapeHtml(wDisplay)} × ${escapeHtml(item.reps)}`}</div>
      </div>
      <div class="flex items-center gap-3">
        <div class="text-xs font-mono text-muted">${isCardio ? `${escapeHtml(item.weight)} min` : item.weight === 'BW' ? '-' : `${(item.weight * item.reps * (item.setCount || 1)).toFixed(0)} kg`}</div>
        <button type="button" class="edit-log-btn text-muted hover:text-accent transition min-h-11 min-w-11 inline-flex items-center justify-center" aria-label="${item.setIndex != null ? `Edit ${escapeHtml(item.exercise)} set ${item.setIndex + 1}` : `Edit ${escapeHtml(item.exercise)}`}"><i class="fa-solid fa-pen"></i></button>
      </div>
    `;
  } else if (item.type === 'bodyweight') {
    el.innerHTML = `
      <div class="flex-1 flex items-center gap-2"><i class="fa-solid fa-weight-scale text-subtle text-xs"></i><span class="font-semibold text-fg2 text-sm">Body Weight</span></div>
      <div class="flex items-center gap-3">
        <div class="font-bold text-fg text-sm">${escapeHtml(item.weight)}kg</div>
        <button type="button" class="edit-log-btn text-muted hover:text-accent transition min-h-11 min-w-11 inline-flex items-center justify-center" aria-label="Edit log"><i class="fa-solid fa-pen"></i></button>
      </div>
    `;
  }
  attachEditListeners(el, item, false);
  return el;
}

function buildSessionRow(w) {
  const el = document.createElement('div');
  el.className = 'flex justify-between items-center py-3 border-b border-line-soft last:border-0 group';
  const isCardio = cardioExercises.includes(w.exercise);
  const wDisplay = w.weight === 'BW' ? 'BW' : `${w.weight}kg`;

  el.innerHTML = `
    <div class="flex-1">
      <div class="font-semibold text-fg2 text-sm">${escapeHtml(w.exercise)} <span class="text-xs text-subtle font-normal ml-1">${(w.setCount || 1) > 1 ? escapeHtml(`${w.setCount} SETS`) : ''}</span></div>
      <div class="text-xs text-subtle mt-0.5">${isCardio ? `${escapeHtml(w.weight)} mins` : `${escapeHtml(w.weight === 'BW' ? 'BW' : `${w.weight}kg`)} × ${escapeHtml(w.reps)}`}</div>
    </div>
    <div class="flex items-center gap-1">
      <button type="button" class="edit-log-btn text-muted hover:text-accent transition min-h-11 min-w-11 inline-flex items-center justify-center" aria-label="${w.setIndex != null ? `Edit ${escapeHtml(w.exercise)} set ${w.setIndex + 1}` : `Edit ${escapeHtml(w.exercise)}`}"><i class="fa-solid fa-pen"></i></button>
    </div>
  `;

  attachEditListeners(el, w, true);
  return el;
}

const expandedGroups = new Set();

function formatSetSummary(sets) {
  const weights = [...new Set(sets.map((w) => w.weight))];
  const fmt = (wt) => (wt === 'BW' ? 'BW' : `${wt}kg`);
  if (weights.length === 1) return `${fmt(weights[0])} × ${sets.map((w) => w.reps).join(' · ')}`;
  return sets.map((w) => `${fmt(w.weight)}×${w.reps}`).join(', ');
}

// One row per exercise for program sets; tap to show (and edit) single sets
function buildSetGroup(group, buildRow) {
  const wrap = document.createElement('div');
  wrap.className = 'border-b border-line-soft last:border-0';
  const expanded = expandedGroups.has(group.key);
  const volume = group.sets.reduce((sum, w) => sum + (w.weight === 'BW' ? 0 : w.weight * w.reps), 0);

  const header = document.createElement('button');
  header.type = 'button';
  header.className = 'w-full min-h-11 flex justify-between items-center py-3 text-left';
  header.innerHTML = `
    <div class="flex-1">
      <div class="font-semibold text-fg2 text-sm">${escapeHtml(group.exercise)} <span class="text-xs text-subtle font-normal ml-1">${escapeHtml(`${group.sets.length} ${group.sets.length === 1 ? 'SET' : 'SETS'}`)}</span></div>
      <div class="text-xs text-subtle mt-0.5">${escapeHtml(formatSetSummary(group.sets))}</div>
    </div>
    <div class="flex items-center gap-3">
      <div class="text-xs font-mono text-muted">${volume ? `${volume.toFixed(0)} kg` : '-'}</div>
      <span class="text-muted p-2"><i class="fa-solid fa-chevron-down text-xs transition-transform ${expanded ? 'rotate-180' : ''}"></i></span>
    </div>
  `;
  header.addEventListener('click', () => {
    if (expandedGroups.has(group.key)) expandedGroups.delete(group.key);
    else expandedGroups.add(group.key);
    wrap.replaceWith(buildSetGroup(group, buildRow));
  });
  wrap.appendChild(header);

  if (expanded) {
    const list = document.createElement('div');
    list.className = 'ml-3 pl-3 border-l border-raised mb-2';
    group.sets.forEach((w) => list.appendChild(buildRow(w)));
    wrap.appendChild(list);
  }
  return wrap;
}

export function renderHistory(items) {
  const container = document.getElementById('history-list');
  if (items.length === 0) {
    const searching = Boolean(document.getElementById('history-search')?.value.trim());
    container.innerHTML = searching
      ? '<div class="text-center text-subtle mt-10 text-sm">No matching sessions.</div>'
      : '<div class="text-center text-subtle mt-10 text-sm">No history yet. Logged sessions will show up here.</div>';
    return;
  }

  const grouped = {};
  items.forEach((item) => {
    const dateObj = item.timestamp ? item.timestamp.toDate() : new Date();
    const dateId = getLocalDateId(dateObj);
    if (!grouped[dateId]) grouped[dateId] = [];
    grouped[dateId].push(item);
  });

  container.innerHTML = '';
  Object.keys(grouped)
    .sort()
    .reverse()
    .forEach((dateId) => {
      const dateObj = grouped[dateId][0].timestamp ? grouped[dateId][0].timestamp.toDate() : new Date();
      const dateStr = dateObj.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const sessionName = state.sessionsCache[dateId] || '';
      const programKey = grouped[dateId].find((item) => item.programDay)?.programDay;
      const heading = sessionHeading({
        name: sessionName,
        programLabel: programDays[programKey]?.label || '',
        dateLabel: dateStr,
      });

    const dayContainer = document.createElement('div');
    dayContainer.className = 'mb-8';

    const dateHeader = document.createElement('div');
    dateHeader.className = 'flex justify-between items-end border-b border-line pb-2 mb-2';

    const leftDiv = document.createElement('div');
    if (heading.dateLabel) {
      const dateSpan = document.createElement('span');
      dateSpan.className = 'text-xs text-accent uppercase tracking-widest font-semibold';
      dateSpan.textContent = heading.dateLabel;
      leftDiv.appendChild(dateSpan);
    }

    const nameContainer = document.createElement('div');
    nameContainer.className = 'flex items-center gap-1 cursor-pointer mt-1';
    const nameSpan = document.createElement('span');
    nameSpan.className = 'text-fg text-lg font-bold';
    nameSpan.textContent = heading.title;
    const renameBtn = document.createElement('button');
    renameBtn.type = 'button';
    renameBtn.className = 'min-h-11 min-w-11 inline-flex items-center justify-center text-muted';
    renameBtn.setAttribute('aria-label', 'Rename session');
    renameBtn.innerHTML = '<i class="fa-solid fa-pen text-xs"></i>';
    nameContainer.append(nameSpan, renameBtn);

    nameContainer.addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'text';
      input.value = sessionName;
      input.placeholder = 'Name this session...';
      input.className =
        'bg-transparent text-fg text-lg font-bold focus:outline-none border-b border-ring w-full max-w-[200px]';
      leftDiv.replaceChild(input, nameContainer);
      input.focus();

      let saving = false;
      const save = async () => {
        if (saving) return;
        saving = true;
        const val = input.value.trim();
        try {
          if (val !== sessionName) {
            await saveSessionName(dateId, val);
            showToast('Session renamed');
          }
        } catch {
          showToast('Error saving session name', true);
        } finally {
          saving = false;
          refreshHistoryView();
        }
      };

      input.addEventListener('blur', save);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') input.blur();
      });
    });

    leftDiv.appendChild(nameContainer);
    dateHeader.appendChild(leftDiv);
    const countSpan = document.createElement('span');
    countSpan.className = 'text-xs text-subtle font-mono';
    countSpan.textContent = logsLabel(groupProgramSets(grouped[dateId]).length);
    dateHeader.appendChild(countSpan);
    dayContainer.appendChild(dateHeader);

    const listContainer = document.createElement('div');
    groupProgramSets(grouped[dateId]).forEach((item) => {
      listContainer.appendChild(item.type === 'set-group' ? buildSetGroup(item, buildHistoryRow) : buildHistoryRow(item));
    });
    dayContainer.appendChild(listContainer);
    container.appendChild(dayContainer);
  });
}

export function renderSessionLogs(workouts) {
  const container = document.getElementById('today-list');
  const dateId = getSelectedLogDateId();
  const sessionWorkouts = workouts.filter((w) => {
    if (!w.timestamp) return false;
    return getLocalDateId(w.timestamp.toDate()) === dateId;
  });

  if (sessionWorkouts.length === 0) {
    container.innerHTML = '<div class="text-muted text-xs tracking-wide">No logs for this session yet.</div>';
    return;
  }

  container.innerHTML = '';
  groupProgramSets(sessionWorkouts).forEach((w) => {
    container.appendChild(w.type === 'set-group' ? buildSetGroup(w, buildSessionRow) : buildSessionRow(w));
  });
}
