import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../lib/firestore.js';
import { state } from '../lib/state.js';
import { getLocalDateId, showToast } from '../lib/utils.js';
import { detrainPlan, rampLine, welcomeLine } from '../lib/detraining.js';
import { createHoldRepeat, holdSchedule } from '../lib/holdRepeat.js';
import { isPersonalRecord, progressLine } from '../lib/progress.js';
import { cardioExercises } from '../lib/constants.js';
import { addUserDoc, deleteUserDoc, updateUserDoc } from '../lib/writes.js';
import { isPreviewSession } from '../lib/previewMode.js';
import {
  alreadyLoggedSet,
  formatKg,
  ignoreRepeatTap,
  logDate,
  loggedLoad,
  loggedSetLine,
  canUndoLoggedSet,
  mergeTarget,
  mondayFirstOrder,
  progressSummary,
  resolveDayKey,
  setCircleKind,
  setLogKey,
  shortDayLabel,
  shouldStartRest,
  typedPullupLoad,
  typedWeight,
  weightFieldValue,
} from '../lib/planView.js';
import { applyPlanSwaps, swapChoices } from '../lib/swapView.js';
import {
  PROGRAM_ID,
  blockForWeek,
  dayKeyForDate,
  defaultStartDateId,
  getDayPlan,
  nextTarget,
  lastSessionSets,
  pastSessions,
  programDays,
  restSecondsFor,
  weekBadge,
  weekNumber,
  weekSchedule,
  stepWeight,
} from '../lib/program.js';
import { startRest, stopRest } from './navigation.js';
import { getSelectedLogDateId, saveSessionName } from './sessions.js';

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DETRAIN_DISMISS_KEY = 'reptrack-detrain-dismiss';
const SKIP_KEY = 'reptrack-skipped';
const SWAP_KEY = 'reptrack-swaps';
let swapOpen = null;
const claimedSets = new Set();
const loggedAt = new Map();
let setPointerDown = false;

function readDismissed() {
  try {
    return new Set(JSON.parse(localStorage.getItem(DETRAIN_DISMISS_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

let dismissedDetrain = null;

function dismissId(exercise, since) {
  return `${state.currentUser?.uid}|${exercise}|${since}`;
}

function isDismissed(exercise, since) {
  if (!dismissedDetrain) dismissedDetrain = readDismissed();
  return dismissedDetrain.has(dismissId(exercise, since));
}

function dismissDetrain(exercise, since) {
  if (!dismissedDetrain) dismissedDetrain = readDismissed();
  dismissedDetrain.add(dismissId(exercise, since));
  try {
    localStorage.setItem(DETRAIN_DISMISS_KEY, JSON.stringify([...dismissedDetrain]));
  } catch {
    // The in-memory set still hides it until reload.
  }
}

let startDateId = null;
let dayOverride = null; // { dateId, dayKey } when the user picks a different workout for a date
const weightOverrides = new Map();
const pending = new Set();
let lastSetUndo;

const settingsRef = () => doc(db, 'users', state.currentUser.uid, 'settings', 'program');
const dateIdOf = (w) => (w.timestamp ? getLocalDateId(w.timestamp.toDate()) : null);

function readSkipped() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SKIP_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function writeSkipped(set) {
  try {
    localStorage.setItem(SKIP_KEY, JSON.stringify([...set]));
  } catch {
    // Private mode: skip only lasts for this visit.
  }
}

function skipId(dateId, exercise) {
  return `${dateId}|${exercise}`;
}

function isSkipped(dateId, exercise) {
  return readSkipped().has(skipId(dateId, exercise));
}

function setSkipped(dateId, exercise, skipped) {
  const set = readSkipped();
  if (skipped) set.add(skipId(dateId, exercise));
  else set.delete(skipId(dateId, exercise));
  writeSkipped(set);
}

function readSwaps() {
  try {
    return JSON.parse(localStorage.getItem(SWAP_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeSwaps(map) {
  try {
    localStorage.setItem(SWAP_KEY, JSON.stringify(map));
  } catch {
    // Private mode: the swap only lasts for this visit.
  }
}

function swapsFor(dateId) {
  return readSwaps()[dateId] || {};
}

function setSwap(dateId, original, next) {
  const all = readSwaps();
  const day = { ...(all[dateId] || {}) };
  if (next) day[original] = next;
  else delete day[original];
  if (Object.keys(day).length) all[dateId] = day;
  else delete all[dateId];
  writeSwaps(all);
}

function planFor(dateId) {
  const dayKey = currentDayKey(dateId);
  const week = weekNumber(startDateId, dateId);
  const plan = getDayPlan(dayKey, week);
  return { ...plan, items: applyPlanSwaps(plan.items, swapsFor(dateId)) };
}

function sessionFinished(plan, dateId) {
  let done = 0;
  let total = 0;
  for (const item of plan.items) {
    if (!item.cardio && isSkipped(dateId, item.name)) continue;
    if (item.cardio) {
      total += 1;
      if (todaysDocs(dateId, item.name).length) done += 1;
    } else {
      total += item.sets;
      done += Math.min(item.sets, todaysDocs(dateId, item.name).length);
    }
  }
  return total > 0 && done >= total;
}

function stampOf(date) {
  return { toDate: () => date };
}

async function refreshAfterLocalWrite() {
  const { renderSessionLogs, renderHistory } = await import('./history.js');
  renderSessionLogs(state.workoutsCache);
  renderHistory([...state.workoutsCache, ...state.bodyweightCache]);
  renderPlan();
}

function revealNextSet() {
  const next = document.querySelector('#plan-body button[aria-label^="Log "]');
  if (!next) return;
  const cover = document.getElementById('above-nav')?.getBoundingClientRect().top ?? window.innerHeight;
  if (next.getBoundingClientRect().bottom <= cover - 8) return;
  next.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

export async function loadProgramSettings() {
  if (!state.currentUser) return;
  // ponytail: render with a local default first — don't block UI on Firestore get/set
  if (!startDateId) {
    startDateId = defaultStartDateId(getLocalDateId());
    renderPlan();
  }
  try {
    const snap = await getDoc(settingsRef());
    const remote = snap.exists() ? snap.data().startDate : null;
    if (remote) {
      if (remote !== startDateId) {
        startDateId = remote;
        renderPlan();
      }
      return;
    }
    if (!isPreviewSession()) await setDoc(settingsRef(), { startDate: startDateId }, { merge: true });
  } catch {
    renderPlan();
  }
}

function currentDayKey(dateId) {
  return resolveDayKey(dateId, dayOverride, state.workoutsCache, dateIdOf);
}

function todaysDocs(dateId, exercise) {
  return state.workoutsCache.filter(
    (w) => w.program === PROGRAM_ID && w.exercise === exercise && dateIdOf(w) === dateId,
  );
}

function exerciseKey(dateId, exercise) {
  return `${state.currentUser.uid}|${dateId}|${exercise}`;
}

function targetFor(item, dateId, docs) {
  const computed = nextTarget(item, pastSessions(state.workoutsCache, item.name, dateId, dateIdOf));
  return mergeTarget(computed, docs, weightOverrides.get(exerciseKey(dateId, item.name)));
}

async function ensureSessionName(dateId, label) {
  if (state.sessionsCache[dateId]) return;
  try {
    await saveSessionName(dateId, label);
  } catch {
    // non-critical
  }
}

function startRestTimer(item) {
  startRest(item?.restSeconds || restSecondsFor(item) || 90);
}

async function withPending(key, fn, onError = () => showToast('Error saving', true)) {
  if (pending.has(key)) return false;
  pending.add(key);
  try {
    await fn();
    return true;
  } catch {
    onError();
    return false;
  } finally {
    pending.delete(key);
  }
}

function logSet(plan, item, itemIndex, setIndex, dateId, target, key) {
  const docs = todaysDocs(dateId, item.name);
  if (alreadyLoggedSet(claimedSets, docs, dateId, item.name, setIndex)) return;
  const uid = state.currentUser.uid;
  const claim = setLogKey(dateId, item.name, setIndex);
  claimedSets.add(claim);
  loggedAt.set(claim, Date.now());
  if (isPreviewSession()) {
    const payload = {
      exercise: item.name,
      weight: loggedLoad(target.weight, item),
      plannedWeight: loggedLoad(target.weight, item),
      reps: target.reps,
      setCount: 1,
      timestamp: logDate(dateId, itemIndex),
      dateStr: logDate(dateId, 0).toLocaleDateString(),
      program: PROGRAM_ID,
      programDay: plan.key,
      setIndex,
      targetSets: item.sets,
      targetReps: target.reps,
      deload: !!item.deload,
    };
    void addUserDoc('workouts', payload).then((ref) => {
      const finished = sessionFinished(plan, dateId);
      if (shouldStartRest({ supersetFirst: !!item.supersetFirst, sessionFinished: finished })) startRestTimer(item);
      else if (finished) stopRest();
      ensureSessionName(dateId, plan.label);
      void refreshAfterLocalWrite().then(revealNextSet);
      lastSetUndo?.dismiss();
      lastSetUndo = {
        id: ref.id,
        dismiss: showToast(`Set ${setIndex + 1} logged`, false, {
          label: 'Undo',
          run: () => {
            claimedSets.delete(claim);
            loggedAt.delete(claim);
            void deleteUserDoc('workouts', ref.id).then(() => refreshAfterLocalWrite());
            if (!item.supersetFirst) stopRest();
            showToast('Set removed');
          },
        }),
      };
    });
    return;
  }
  const payload = {
    exercise: item.name,
    weight: loggedLoad(target.weight, item),
    plannedWeight: loggedLoad(target.weight, item),
    reps: target.reps,
    setCount: 1,
    timestamp: logDate(dateId, itemIndex),
    dateStr: logDate(dateId, 0).toLocaleDateString(),
    program: PROGRAM_ID,
    programDay: plan.key,
    setIndex,
    targetSets: item.sets,
    targetReps: target.reps,
    deload: !!item.deload,
  };
  const localId = `local-${claim}`;
  const local = { id: localId, type: 'workout', pending: true, ...payload, timestamp: stampOf(payload.timestamp) };
  state.workoutsCache = [local, ...state.workoutsCache.filter((w) => w.id !== localId)];
  const finished = sessionFinished(plan, dateId);
  const startedRest = shouldStartRest({ supersetFirst: !!item.supersetFirst, sessionFinished: finished });
  if (startedRest) startRestTimer(item);
  else if (finished) stopRest();
  ensureSessionName(dateId, plan.label);
  void refreshAfterLocalWrite().then(revealNextSet);
  lastSetUndo?.dismiss();

  let savedId = localId;
  let cancelled = false;
  const write = addUserDoc('workouts', payload)
    .then((ref) => {
      savedId = ref.id;
      local.id = ref.id;
      if (cancelled) return deleteUserDoc('workouts', ref.id);
      return ref;
    })
    .catch(() => {
      claimedSets.delete(claim);
      state.workoutsCache = state.workoutsCache.filter((w) => w.id !== localId && w.id !== savedId);
      void refreshAfterLocalWrite();
      showToast('Error saving', true);
    });

  lastSetUndo = {
    id: localId,
    dismiss: showToast(`Set ${setIndex + 1} logged`, false, {
      label: 'Undo',
      run: () => {
        const logged = state.workoutsCache.find((w) => w.id === savedId || w.id === localId);
        if (state.currentUser?.uid !== uid || !canUndoLoggedSet(logged, target)) return;
        if (startedRest) stopRest();
        cancelled = true;
        claimedSets.delete(claim);
        loggedAt.delete(claim);
        state.workoutsCache = state.workoutsCache.filter((w) => w.id !== savedId && w.id !== localId);
        void refreshAfterLocalWrite();
        void write.then(() => {
          if (savedId !== localId) return deleteUserDoc('workouts', savedId);
        });
        showToast('Set removed');
      },
    }),
  };
}

function editSet(item, set, key, chipId, savedWeight) {
  if (pending.has(key)) return;
  const uid = state.currentUser.uid;
  const setId = set.id;
  const dialog = document.getElementById('plan-set-editor');
  const form = document.getElementById('plan-set-form');
  const weight = document.getElementById('plan-set-weight');
  const reps = document.getElementById('plan-set-reps');
  const save = document.getElementById('plan-set-save');
  const remove = document.getElementById('plan-set-remove');
  const cancel = document.getElementById('plan-set-cancel');
  const error = document.getElementById('plan-set-editor-error');
  const bodyweight = item.equip === 'bw' && !item.loadable;
  document.getElementById('plan-set-editor-details').textContent = `${item.name} · Set ${set.setIndex + 1}`;
  document.getElementById('plan-set-weight-label').textContent = item.loadable
    ? 'Load (kg, BW, or minus for assist)'
    : bodyweight ? 'Load' : item.each ? 'Load (kg each)' : 'Load (kg)';
  weight.type = 'text';
  weight.readOnly = bodyweight;
  weight.min = item.loadable ? '' : '0';
  weight.step = '0.1';
  weight.inputMode = item.loadable ? 'text' : 'decimal';
  weight.value = item.loadable ? weightFieldValue(set.weight) : set.weight;
  reps.value = set.reps;
  document.getElementById('plan-set-reps-label').textContent = item.timed ? 'Seconds' : 'Reps';
  error.textContent = '';

  async function writeSet(change, successMessage) {
    if (state.currentUser?.uid !== uid) {
      dialog.close();
      return;
    }
    save.disabled = remove.disabled = cancel.disabled = true;
    error.textContent = '';
    const saved = await withPending(key, change, () => {
      error.textContent = 'Could not update this set. Try again.';
    });
    save.disabled = remove.disabled = cancel.disabled = false;
    if (!saved) return;
    if (lastSetUndo?.id === set.id) lastSetUndo.dismiss();
    dialog.close();
    showToast(successMessage);
  }

  form.onsubmit = (event) => {
    event.preventDefault();
    writeSet(() => updateUserDoc('workouts', setId, {
      weight: bodyweight ? set.weight : item.loadable ? loggedLoad(typedPullupLoad(weight.value) ?? set.weight, item) : Number(weight.value),
      reps: reps.valueAsNumber,
      // Older sets stored only the actual weight, so retain the current saved plan on first edit.
      plannedWeight: set.plannedWeight ?? savedWeight,
    }).then(() => refreshAfterLocalWrite()), 'Set updated');
  };
  remove.onclick = () => writeSet(() => deleteUserDoc('workouts', setId).then(() => {
    claimedSets.delete(setLogKey(getSelectedLogDateId(), item.name, set.setIndex));
    return refreshAfterLocalWrite();
  }), 'Set removed');
  cancel.onclick = () => dialog.close();
  dialog.oncancel = (event) => {
    if (pending.has(key)) event.preventDefault();
  };
  dialog.onclose = () => document.getElementById(chipId)?.focus();
  dialog.showModal();
  if (bodyweight) reps.focus();
}

function onCardioTap(plan, item, itemIndex, dateId) {
  const existing = todaysDocs(dateId, item.name)[0];
  const key = `${dateId}|${item.name}`;
  if (pending.has(key)) return;
  withPending(key, async () => {
    if (existing) {
      await deleteUserDoc('workouts', existing.id);
      await refreshAfterLocalWrite();
      showToast(`${item.name} removed`);
      return;
    }
    const payload = {
      exercise: item.name,
      weight: item.minutes,
      reps: 0,
      setCount: 1,
      timestamp: logDate(dateId, itemIndex),
      dateStr: logDate(dateId, 0).toLocaleDateString(),
      program: PROGRAM_ID,
      programDay: plan.key,
    };
    let write;
    if (isPreviewSession()) {
      write = addUserDoc('workouts', payload);
      await write;
    } else {
      const local = {
        id: `local-${key}`,
        type: 'workout',
        pending: true,
        ...payload,
        timestamp: stampOf(payload.timestamp),
      };
      state.workoutsCache = [local, ...state.workoutsCache];
      write = addUserDoc('workouts', payload)
        .then((ref) => {
          local.id = ref.id;
          return ref;
        })
        .catch(() => {
          state.workoutsCache = state.workoutsCache.filter((w) => w.id !== local.id);
          showToast('Error saving', true);
          void refreshAfterLocalWrite();
        });
    }
    ensureSessionName(dateId, plan.label);
    await refreshAfterLocalWrite();
    if (sessionFinished(plan, dateId)) stopRest();
    lastSetUndo?.dismiss();
    lastSetUndo = {
      id: todaysDocs(dateId, item.name)[0]?.id,
      dismiss: showToast(`${item.name} done`, false, {
        label: 'Undo',
        run: () => {
          void Promise.resolve(write).then((ref) => {
            const id = ref?.id || todaysDocs(dateId, item.name)[0]?.id;
            if (!id || String(id).startsWith('local-')) return;
            return deleteUserDoc('workouts', id).then(() => refreshAfterLocalWrite());
          });
          showToast(`${item.name} removed`);
        },
      }),
    };
  });
}

function bindStepper(button, apply) {
  const hold = createHoldRepeat(holdSchedule);
  let fromPointer = false;
  const end = () => {
    const was = hold.holding;
    hold.stop();
    button.removeEventListener('pointerup', end);
    button.removeEventListener('pointercancel', end);
    if (was && button.isConnected) renderPlan();
  };
  button.addEventListener('pointerdown', (e) => {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();
    fromPointer = true;
    setTimeout(() => {
      fromPointer = false;
    }, 700);
    hold.stop();
    button.removeEventListener('pointerup', end);
    button.removeEventListener('pointercancel', end);
    apply();
    hold.start(() => {
      if (!button.isConnected) return false;
      apply();
    });
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
    try {
      button.setPointerCapture?.(e.pointerId);
    } catch {
      // The pointer can already be gone on a very fast tap.
    }
  });
  button.addEventListener('click', (e) => {
    if (fromPointer || e.detail !== 0) {
      fromPointer = false;
      return;
    }
    apply();
    renderPlan();
  });
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function setCircle(reps, targetReps, label) {
  const btn = el('button');
  btn.type = 'button';
  btn.setAttribute('aria-label', label);
  const base =
    'w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold transition active:scale-95 select-none';
  const kind = setCircleKind(reps, targetReps);
  if (kind === 'empty') {
    btn.className = `${base} bg-input border-2 border-muted text-muted`;
    btn.textContent = targetReps;
  } else if (kind === 'hit') {
    btn.className = `${base} bg-accent text-on-accent`;
    btn.innerHTML = '<i class="fa-solid fa-check"></i>';
  } else {
    btn.className = `${base} ${kind === 'over' ? 'bg-accent text-on-accent' : 'bg-amber-500/20 border border-amber-500/50 text-warn'}`;
    btn.textContent = reps;
  }
  return btn;
}

function renderLiftRow(plan, item, index, liftNumber, dateId) {
  const row = el('div', 'py-4 border-b border-line-soft last:border-0');
  if (isSkipped(dateId, item.name)) {
    const skipped = el('div', 'flex items-center justify-between gap-3');
    skipped.append(el('div', 'text-sm font-semibold text-muted', `${liftNumber}. ${item.name}`));
    const undo = el('button', 'min-h-11 px-3 rounded-full bg-input text-fg text-sm font-semibold', 'Undo skip');
    undo.type = 'button';
    undo.onclick = () => {
      setSkipped(dateId, item.name, false);
      renderPlan();
    };
    skipped.append(undo);
    row.append(skipped);
    return { row, done: 0, total: 0 };
  }
  const docs = todaysDocs(dateId, item.name).sort((a, b) => a.setIndex - b.setIndex);
  const target = targetFor(item, dateId, docs);
  const sets = Array.from({ length: item.sets }, (_, index) => docs.find((set) => set.setIndex === index));
  const allSetsLogged = sets.every(Boolean);
  const history = state.workoutsCache.filter((w) => w.exercise === item.name);
  const pr = sets.some((set) => set && isPersonalRecord(set, history.filter((w) => w.id !== set.id)));

  const top = el('div', 'flex flex-wrap items-start justify-between gap-2');
  const info = el('div', 'min-w-[10rem] flex-1');
  const title = el('div', 'text-sm font-semibold text-fg2 flex flex-wrap items-center gap-2');
  title.append(document.createTextNode(`${liftNumber}. ${item.name}`));
  if (pr) title.append(el('span', 'pr-badge rounded-full bg-accent text-on-accent text-xs font-bold px-2 py-0.5', 'PR'));
  info.append(title);

  const meta = el('div', 'text-xs mt-1 flex flex-wrap gap-x-2');
  const unit = item.timed ? 's' : '';
  meta.append(el('span', 'text-muted font-mono', `${item.sets} × ${target.reps}${unit}${item.each ? ' ea' : ''}${item.note ? ` (${item.note})` : ''}`));
  if (item.superset) {
    const text = item.supersetFirst ? `No rest, go to ${item.superset}` : `Superset w/ ${item.superset}`;
    meta.append(el('span', 'text-info', text));
  }
  info.append(meta);
  top.append(info);

  const rightCol = el('div', 'flex items-center justify-end gap-2 ml-auto');
  if (!allSetsLogged && (target.weight !== 'BW' || item.loadable)) {
    const weightBox = el('div', 'flex items-center gap-1');
    const minus = el('button', 'w-11 h-11 rounded-full bg-input text-muted hover:text-fg text-sm select-none');
    minus.type = 'button';
    minus.style.touchAction = 'none';
    minus.innerHTML = '<i class="fa-solid fa-minus"></i>';
    minus.setAttribute('aria-label', `Lower ${item.name} next set weight`);
    const plus = el('button', 'w-11 h-11 rounded-full bg-input text-muted hover:text-fg text-sm select-none');
    plus.type = 'button';
    plus.style.touchAction = 'none';
    plus.innerHTML = '<i class="fa-solid fa-plus"></i>';
    plus.setAttribute('aria-label', `Raise ${item.name} next set weight`);
    let live = target.weight;
    const field = el('input', 'bg-input text-fg text-base font-bold w-[4.5rem] min-h-11 text-center rounded-xl focus:outline-none');
    field.type = 'text';
    field.inputMode = 'decimal';
    field.autocomplete = 'off';
    field.dataset.nextWeight = '1';
    field.value = weightFieldValue(live);
    field.setAttribute('aria-label', `${item.name} next set weight in kg`);
    const showLive = () => {
      field.value = weightFieldValue(live);
    };
    const commitTyped = () => {
      const typed = item.loadable ? typedPullupLoad(field.value) : typedWeight(field.value);
      if (typed == null) {
        showLive();
        return live;
      }
      live = item.loadable ? loggedLoad(typed, item) : typed;
      weightOverrides.set(exerciseKey(dateId, item.name), live);
      showLive();
      return live;
    };
    field.addEventListener('blur', () => {
      commitTyped();
      setTimeout(() => {
        if (setPointerDown) return;
        if (document.activeElement?.dataset?.nextWeight) return;
        renderPlan();
      }, 0);
    });
    field.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        field.blur();
      }
    });
    const apply = (direction) => {
      live = stepWeight(item, commitTyped(), direction);
      weightOverrides.set(exerciseKey(dateId, item.name), live);
      showLive();
    };
    bindStepper(minus, () => apply(-1));
    bindStepper(plus, () => apply(1));
    weightBox.append(minus, field, plus);
    rightCol.append(el('span', 'text-xs uppercase tracking-widest text-muted', 'Next set'), weightBox);
  } else if (!allSetsLogged) {
    rightCol.append(el('span', 'text-sm font-bold text-fg', 'BW'));
  } else {
    const logged = docs.filter(Boolean);
    if (logged.length) rightCol.append(el('span', 'text-sm font-semibold text-fg', loggedSetLine(logged, item.each)));
  }

  top.append(rightCol);
  row.append(top);
  const last = lastSessionSets(state.workoutsCache, item.name, dateId, dateIdOf, item.sets || 3);
  const line = last ? progressLine(last, target.weight, { each: !!item.each }) : '';
  if (line) row.append(el('div', 'text-xs text-muted mt-1 leading-snug', line));
  if (item.swappedFrom) row.append(el('div', 'text-xs text-muted mt-1', `Swapped from ${item.swappedFrom}`));
  if (item.equip !== 'bw' && !item.deload) row.append(detrainNote(item, dateId, target.weight, !allSetsLogged));

  const circles = el('div', 'flex gap-3 mt-3');
  let done = 0;
  sets.forEach((d, s) => {
    const label = `${item.name} set ${s + 1}`;
    const key = `${exerciseKey(dateId, item.name)}|${s}`;
    const unitLabel = item.timed ? 'seconds' : 'reps';
    const btn = setCircle(d?.reps, target.reps, d
      ? `Edit ${label}, ${formatKg(d.weight, item.each)}, ${d.reps} ${unitLabel}`
      : `Log ${label}, ${formatKg(target.weight, item.each)}, ${target.reps} ${unitLabel}`);
    btn.id = `plan-${plan.key}-${index}-set-${s}`;
    btn.addEventListener('pointerdown', () => {
      setPointerDown = true;
    });
    btn.addEventListener('pointerup', () => {
      setTimeout(() => {
        setPointerDown = false;
      }, 0);
    });
    btn.addEventListener('pointercancel', () => {
      setPointerDown = false;
    });
    if (d) {
      done++;
      btn.title = `${formatKg(d.weight, item.each)} × ${d.reps}`;
      btn.onclick = () => {
        if (ignoreRepeatTap(loggedAt.get(setLogKey(dateId, item.name, s)))) return;
        editSet(item, d, key, btn.id, target.savedWeight);
      };
    } else {
      btn.onclick = () => {
        const typedField = row.querySelector('input[data-next-weight]');
        if (typedField) {
          const typed = item.loadable ? typedPullupLoad(typedField.value) : typedWeight(typedField.value);
          if (typed != null) weightOverrides.set(exerciseKey(dateId, item.name), item.loadable ? loggedLoad(typed, item) : typed);
        }
        const liveDocs = todaysDocs(dateId, item.name).sort((a, b) => a.setIndex - b.setIndex);
        const liveTarget = targetFor(item, dateId, liveDocs);
        logSet(plan, item, index, s, dateId, liveTarget, key);
      };
    }
    circles.append(btn);
  });
  row.append(circles);
  if (!allSetsLogged) {
    const actions = el('div', 'mt-2 flex flex-wrap gap-2');
    const original = item.swappedFrom || item.name;
    if (!docs.length) {
      const swap = el('button', 'min-h-11 min-w-11 px-3 text-xs font-semibold uppercase tracking-widest text-muted', item.swappedFrom ? 'Swap back' : 'Swap');
      swap.type = 'button';
      swap.setAttribute('aria-label', item.swappedFrom ? `Swap ${item.name} back to ${original}` : `Swap ${item.name} today`);
      swap.onclick = () => {
        if (item.swappedFrom) {
          setSwap(dateId, original, null);
          swapOpen = null;
          renderPlan();
          return;
        }
        swapOpen = swapOpen === original ? null : original;
        renderPlan();
      };
      actions.append(swap);
    }
    const skip = el('button', 'min-h-11 min-w-11 px-3 text-xs font-semibold uppercase tracking-widest text-muted', 'Skip');
    skip.type = 'button';
    skip.setAttribute('aria-label', `Skip ${item.name} today`);
    skip.onclick = () => {
      setSkipped(dateId, item.name, true);
      renderPlan();
    };
    actions.append(skip);
    row.append(actions);
    if (swapOpen === original && !item.swappedFrom) {
      const taken = plan.items.map((entry) => entry.name);
      const choices = swapChoices(original, taken);
      const picker = el('div', 'mt-2 flex flex-wrap gap-2');
      if (!choices.length) picker.append(el('span', 'text-xs text-muted', 'No swap for this lift today.'));
      choices.forEach((choice) => {
        const btn = el('button', 'min-h-11 px-3 rounded-full bg-input text-fg text-sm font-semibold', choice);
        btn.type = 'button';
        btn.onclick = () => {
          setSwap(dateId, original, choice);
          swapOpen = null;
          renderPlan();
        };
        picker.append(btn);
      });
      row.append(picker);
    }
  }
  return { row, done, total: item.sets };
}

function detrainLogs() {
  return state.workoutsCache.map((w) => ({
    exercise: w.exercise,
    weight: w.weight,
    dateId: dateIdOf(w),
    cardio: !!w.cardio || cardioExercises.includes(w.exercise),
  }));
}

function detrainNote(item, dateId, todayWeight, canApply) {
  const advice = detrainPlan({
    logs: detrainLogs(),
    exercise: item.name,
    beforeDateId: dateId,
    todayWeight,
    equip: item.equip,
    canApply,
  });
  if (!advice) return document.createTextNode('');
  const dismissed = isDismissed(item.name, advice.since);
  const each = !!item.each;
  if (!dismissed && advice.suggest != null) {
    const note = el('div', 'mt-2');
    note.append(el('p', 'text-xs text-muted leading-snug', welcomeLine(advice, { each })));
    const actions = el('div', 'flex gap-2 mt-1');
    const apply = el('button', 'min-h-11 min-w-11 px-3 rounded-full bg-accent text-on-accent text-sm font-semibold', 'Apply');
    apply.type = 'button';
    apply.setAttribute('aria-label', `Apply ${welcomeLine(advice, { each })}`);
    apply.onclick = () => {
      weightOverrides.set(exerciseKey(dateId, item.name), advice.suggest);
      renderPlan();
    };
    const dismiss = el('button', 'min-h-11 min-w-11 px-3 rounded-full bg-input text-fg text-sm font-semibold', 'Dismiss');
    dismiss.type = 'button';
    dismiss.setAttribute('aria-label', 'Dismiss the lighter starting weight');
    dismiss.onclick = () => {
      dismissDetrain(item.name, advice.since);
      renderPlan();
    };
    actions.append(apply, dismiss);
    note.append(actions);
    return note;
  }
  if (!advice.ramp) return document.createTextNode('');
  return el('p', 'text-xs text-muted mt-1 leading-snug', rampLine(advice, { each }));
}

function renderCardioRow(plan, item, index, dateId) {
  const row = el('div', 'py-4 border-b border-line-soft last:border-0 flex justify-between items-center gap-3');
  const info = el('div');
  info.append(el('div', 'text-sm font-semibold text-fg2', item.name));
  info.append(el('div', 'text-xs text-muted font-mono mt-1', `${item.minutes} min`));
  const done = todaysDocs(dateId, item.name).length > 0;
  const btn = setCircle(done ? 1 : null, 1, `${item.name} done`);
  btn.onclick = () => onCardioTap(plan, item, index, dateId);
  row.append(info, btn);
  return { row, done: done ? 1 : 0, total: 1 };
}

function renderDayPicker(container, dateId, activeKey) {
  const picker = el('div', 'grid grid-cols-7 gap-1 mb-4');
  const naturalKey = dayKeyForDate(dateId);
  weekSchedule.forEach((key, dow) => {
    const order = mondayFirstOrder(dow);
    const btn = el('button', '', null);
    btn.type = 'button';
    btn.style.order = String(order);
    const active = key === activeKey;
    const isNatural = key === naturalKey;
    btn.className = `flex flex-col items-center justify-center min-h-11 rounded-xl text-xs font-semibold uppercase tracking-wide transition ${
      active ? 'bg-fg text-bg' : isNatural ? 'bg-input text-fg' : 'bg-surface text-muted hover:text-fg'
    }`;
    btn.append(el('span', 'text-xs', DAY_LETTERS[dow]));
    btn.append(el('span', 'normal-case', shortDayLabel(programDays[key].label)));
    btn.onclick = () => {
      dayOverride = { dateId, dayKey: key };
      renderPlan();
    };
    picker.append(btn);
  });
  container.append(picker);
}

function renderStartDateEditor(container) {
  const wrap = el('div', 'flex items-center justify-between gap-2 mb-4 text-xs text-subtle');
  wrap.append(el('span', 'uppercase tracking-widest font-semibold', 'Program start'));
  const input = el('input', 'bg-input text-fg text-xs rounded-full px-3 py-1 focus:outline-none');
  input.type = 'date';
  input.value = startDateId;
  input.onchange = async () => {
    if (!input.value) return;
    startDateId = input.value;
    renderPlan();
    if (isPreviewSession()) return;
    try {
      await setDoc(settingsRef(), { startDate: startDateId }, { merge: true });
    } catch {
      showToast('Error saving start date', true);
    }
  };
  wrap.append(input);
  container.append(wrap);
}

let showStartEditor = false;

export function primePlan(dateId) {
  startDateId = dateId;
  renderPlan();
}

export function renderPlan() {
  const container = document.getElementById('plan-body');
  const titleEl = document.getElementById('plan-title');
  const weekEl = document.getElementById('plan-week');
  if (!container || !titleEl || !weekEl) return;
  if (container.contains(document.activeElement) && document.activeElement?.dataset?.nextWeight) return;
  if (!state.currentUser) {
    container.innerHTML =
      '<div class="text-center py-6 text-subtle text-sm">Sign in to see today\'s plan.</div>';
    titleEl.textContent = '—';
    weekEl.textContent = 'Week —';
    return;
  }
  if (!startDateId) return;

  const dateId = getSelectedLogDateId();
  const dayKey = currentDayKey(dateId);
  const week = weekNumber(startDateId, dateId);
  const beforeStart = dateId < startDateId;
  const plan = planFor(dateId);

  titleEl.textContent = plan.label;
  weekEl.textContent = beforeStart ? 'Not started' : weekBadge(week);
  const deloadWeek = !beforeStart && blockForWeek(week).deload;
  weekEl.classList.toggle('text-warn', deloadWeek);
  weekEl.classList.toggle('text-accent', !deloadWeek);
  weekEl.classList.toggle('border-warn/40', deloadWeek);
  weekEl.classList.toggle('border-raised', !deloadWeek);

  container.innerHTML = '';
  renderDayPicker(container, dateId, dayKey);
  if (showStartEditor) renderStartDateEditor(container);

  if (dayKey === 'rest') {
    container.append(el('div', 'text-center py-6 text-subtle text-sm', 'Rest day. Recover, eat, sleep.'));
    container.append(el('div', 'text-center text-xs text-muted', 'Missed a day? Pick it above.'));
    return;
  }

  const progress = el('div', 'flex justify-between items-center text-xs uppercase tracking-widest font-semibold mb-1');
  container.append(progress);
  if (plan.note) container.append(el('div', 'text-xs text-info mb-1', plan.note));

  const list = el('div');
  let done = 0;
  let total = 0;
  let liftNumber = 0;
  plan.items.forEach((item, i) => {
    const r = item.cardio
      ? renderCardioRow(plan, item, i, dateId)
      : renderLiftRow(plan, item, i, ++liftNumber, dateId);
    done += r.done;
    total += r.total;
    list.append(r.row);
  });
  container.append(list);

  const summary = progressSummary(done, total);
  progress.append(el('span', summary.finished ? 'text-accent' : 'text-subtle', summary.text));
  if (done > 0 && plan.items.some((item) => !item.cardio)) {
    progress.append(el('span', 'text-muted normal-case tracking-normal', 'Tap a completed set to edit.'));
  }
}

export function initPlan() {
  document.getElementById('plan-week')?.addEventListener('click', (e) => {
    e.stopPropagation();
    showStartEditor = !showStartEditor;
    renderPlan();
  });
  document.getElementById('input-date')?.addEventListener('change', () => {
    dayOverride = null;
    renderPlan();
  });
}
