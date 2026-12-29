import { flexRoutines } from '../lib/constants.js';
import { confirmDialog } from '../lib/confirm.js';
import { mobilityStartIndex, nextMobilityIndex, previousMobilityIndex, storedMobilitySeconds } from '../lib/mobilityView.js';

const SECONDS_KEY = 'reptrack-mobility-seconds';

const GAP_SECONDS = 5; // "get ready" pause between exercises
const DEFAULT_SECONDS = 60;

const TAB_ON = 'flex-1 min-h-11 py-2.5 text-xs tracking-wide font-semibold rounded-full bg-fg text-bg shadow-sm transition-all';
const TAB_OFF = 'flex-1 min-h-11 py-2.5 text-xs tracking-wide font-semibold rounded-full text-subtle hover:text-fg transition-all';
const TIME_ON = 'flex-timer-btn min-h-11 flex-1 bg-fg text-bg text-xs py-2.5 rounded-full transition-colors font-semibold';
const TIME_OFF = 'flex-timer-btn min-h-11 flex-1 bg-input hover:bg-raised text-muted text-xs py-2.5 rounded-full transition-colors font-medium';

const run = {
  routine: 1,
  seconds: 0, // selected duration, 0 = none picked yet
  index: -1, // exercise being timed
  phase: null, // 'work' | 'gap' | 'paused' | 'done' | null
  pausedLeft: 0,
  pausedFrom: null,
  endsAt: 0,
  done: new Set(),
  tick: null,
  wakeLock: null,
};

const fmt = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
const exercises = () => flexRoutines[run.routine];
const remaining = () =>
  run.phase === 'paused' ? run.pausedLeft : Math.max(0, Math.ceil((run.endsAt - Date.now()) / 1000));
const active = () => run.phase === 'work' || run.phase === 'gap' || run.phase === 'paused';

async function keepScreenOn(on) {
  try {
    if (on && !run.wakeLock && navigator.wakeLock) {
      run.wakeLock = await navigator.wakeLock.request('screen');
      run.wakeLock.addEventListener('release', () => (run.wakeLock = null));
    } else if (!on && run.wakeLock) {
      await run.wakeLock.release();
      run.wakeLock = null;
    }
  } catch {
    // Not supported or not allowed: timer still works
  }
}

function startPhase(phase, index, seconds) {
  run.phase = phase;
  run.index = index;
  run.pausedLeft = 0;
  run.pausedFrom = null;
  run.endsAt = Date.now() + seconds * 1000;
  clearInterval(run.tick);
  run.tick = setInterval(onTick, 250);
  render();
}

function onTick() {
  if (run.phase !== 'work' && run.phase !== 'gap') return;
  // Catch up every phase that ended while the tab was in the background.
  while (remaining() <= 0) {
    if (run.phase === 'work') {
      run.done.add(run.index);
      navigator.vibrate?.([200, 100, 200]);
      if (run.index + 1 >= exercises().length) {
        finish();
        return;
      }
      run.phase = 'gap';
      run.index += 1;
      run.endsAt += GAP_SECONDS * 1000;
    } else {
      run.phase = 'work';
      run.endsAt += run.seconds * 1000;
    }
  }
  render();
}

function startAt(index) {
  if (!run.seconds) run.seconds = DEFAULT_SECONDS;
  for (const i of [...run.done]) if (i >= index) run.done.delete(i);
  keepScreenOn(true);
  startPhase('work', index, run.seconds);
}

function finish() {
  clearInterval(run.tick);
  run.phase = 'done';
  run.index = -1;
  keepScreenOn(false);
  render();
}

function stop() {
  clearInterval(run.tick);
  run.phase = null;
  run.index = -1;
  run.pausedLeft = 0;
  run.pausedFrom = null;
  run.done.clear();
  keepScreenOn(false);
  render();
}

function pauseOrResume() {
  if (run.phase === 'paused') {
    startPhase(run.pausedFrom || 'work', run.index, run.pausedLeft || 1);
    return;
  }
  if (run.phase !== 'work' && run.phase !== 'gap') return;
  run.pausedLeft = remaining();
  run.pausedFrom = run.phase;
  run.phase = 'paused';
  clearInterval(run.tick);
  render();
}

function goBack() {
  if (!active()) return;
  const prev = previousMobilityIndex(run.index);
  startAt(prev == null ? 0 : prev);
}

// Only update the numbers each tick (cheap); full render on phase changes
function renderTimers() {
  const sec = remaining();
  const live = document.getElementById('flex-row-timer');
  if (live) live.textContent = run.phase === 'gap' ? `Next in ${sec}` : fmt(sec);
  const display = document.getElementById('flex-timer-display');
  if (run.phase === 'work' || run.phase === 'gap' || run.phase === 'paused') {
    const gap = run.phase === 'gap' || run.pausedFrom === 'gap';
    display.textContent = gap ? `00:0${sec}` : fmt(sec);
    display.className = `text-3xl font-mono font-light ${run.phase === 'work' ? 'text-accent' : 'text-subtle'} ${
      run.phase === 'work' && sec <= 5 ? 'animate-pulse' : ''
    }`;
  }
}

function render() {
  const running = active();
  const list = exercises();

  document.getElementById('btn-flex-set-1').className = run.routine === 1 ? TAB_ON : TAB_OFF;
  document.getElementById('btn-flex-set-2').className = run.routine === 2 ? TAB_ON : TAB_OFF;
  document.getElementById('flex-set-title').textContent = `Routine ${run.routine}`;
  document.querySelectorAll('.flex-timer-btn').forEach((b) => {
    b.className = Number(b.dataset.time) === run.seconds ? TIME_ON : TIME_OFF;
    b.classList.toggle('hidden', running);
  });
  document.getElementById('flex-timer-cancel').classList.toggle('hidden', !running);
  document.getElementById('flex-timer-next')?.classList.toggle('hidden', !running);
  document.getElementById('flex-timer-prev')?.classList.toggle('hidden', !running);
  const pauseBtn = document.getElementById('flex-timer-pause');
  pauseBtn?.classList.toggle('hidden', !running);
  if (pauseBtn) pauseBtn.textContent = run.phase === 'paused' ? 'Resume' : 'Pause';

  const status = document.getElementById('flex-timer-status');
  const display = document.getElementById('flex-timer-display');
  if (running) {
    const gap = run.phase === 'gap' || run.pausedFrom === 'gap';
    status.textContent = run.phase === 'paused'
      ? `Paused · ${list[run.index]}`
      : gap
        ? `Get ready: ${list[run.index]}`
        : `${run.index + 1} / ${list.length} · ${list[run.index]}`;
    status.className = 'text-xs text-accent font-medium mt-0.5 truncate max-w-[12rem]';
  } else if (run.phase === 'done') {
    status.textContent = 'Routine complete';
    status.className = 'text-xs text-accent font-semibold mt-0.5';
    display.textContent = '00:00';
    display.className = 'text-3xl font-mono text-muted font-light';
  } else {
    status.textContent = 'Pick a time, or tap an exercise';
    status.className = 'text-xs text-subtle mt-0.5';
    display.textContent = '00:00';
    display.className = 'text-3xl font-mono text-muted font-light';
  }

  const l = document.getElementById('flex-list');
  l.innerHTML = '';
  list.forEach((ex, i) => {
    const current = running && i === run.index;
    const done = run.done.has(i);
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `w-full min-h-11 flex items-center gap-4 py-3 px-2 text-left border-b last:border-0 transition-colors ${
      current ? `rounded-xl border-transparent ${run.phase === 'work' ? 'bg-accent/10' : 'bg-input'}` : 'border-line-soft'
    }`;
    row.setAttribute('aria-label', `Start timer from ${ex}`);

    const indexSpan = document.createElement('span');
    indexSpan.className = `text-xs font-mono w-4 shrink-0 ${current ? 'text-accent' : 'text-muted'}`;
    indexSpan.textContent = i + 1;

    const nameSpan = document.createElement('span');
    nameSpan.className = `flex-1 min-w-0 text-sm font-medium ${
      current ? 'text-fg' : done ? 'text-muted line-through decoration-1' : 'text-fg2'
    }`;
    nameSpan.textContent = ex;
    row.append(indexSpan, nameSpan);

    if (current) {
      const timer = document.createElement('span');
      timer.id = 'flex-row-timer';
      timer.className = `shrink-0 font-semibold ${run.phase === 'work' ? 'font-mono text-sm text-accent' : 'text-xs text-subtle'}`;
      row.append(timer);
    } else if (done) {
      const check = document.createElement('i');
      check.className = 'fa-solid fa-check shrink-0 text-accent text-xs';
      row.append(check);
    }

    row.addEventListener('click', () => startAt(i));
    l.appendChild(row);
  });
  if (running) {
    renderTimers();
    document.getElementById('flex-row-timer')?.closest('button')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function skipAhead() {
  if (!active()) return;
  if (run.phase === 'work' || run.pausedFrom === 'work') run.done.add(run.index);
  const next = nextMobilityIndex(run.index, exercises().length);
  if (next == null) {
    finish();
    return;
  }
  startPhase('work', next, run.seconds || DEFAULT_SECONDS);
}

async function selectRoutine(n) {
  if (run.routine === n) return;
  if (active()) {
    const wasPaused = run.phase === 'paused';
    if (!wasPaused) pauseOrResume();
    const ok = await confirmDialog({
      title: 'Switch routine?',
      message: 'This ends the current mobility timer.',
      confirmLabel: 'Switch',
      danger: false,
    });
    if (!ok) {
      if (!wasPaused) pauseOrResume();
      return;
    }
  }
  stop();
  run.routine = n;
  render();
}

export function initMobility() {
  document.getElementById('btn-flex-set-1').addEventListener('click', () => selectRoutine(1));
  document.getElementById('btn-flex-set-2').addEventListener('click', () => selectRoutine(2));
  document.querySelectorAll('.flex-timer-btn').forEach((b) =>
    b.addEventListener('click', () => {
      run.seconds = Number(b.dataset.time);
      try {
        localStorage.setItem(SECONDS_KEY, String(run.seconds));
      } catch {
        // Private mode: duration just won't be remembered.
      }
      startAt(mobilityStartIndex(active(), run.index));
    }),
  );
  document.getElementById('flex-timer-cancel').addEventListener('click', stop);
  document.getElementById('flex-timer-next')?.addEventListener('click', skipAhead);
  document.getElementById('flex-timer-prev')?.addEventListener('click', goBack);
  document.getElementById('flex-timer-pause')?.addEventListener('click', pauseOrResume);
  // Screen lock is released when the app is hidden; take it back on return
  const catchUp = () => {
    if (document.visibilityState === 'hidden') return;
    if (run.phase === 'work' || run.phase === 'gap') {
      keepScreenOn(true);
      onTick();
    }
  };
  document.addEventListener('visibilitychange', catchUp);
  window.addEventListener('pageshow', catchUp);
  try {
    run.seconds = storedMobilitySeconds(localStorage.getItem(SECONDS_KEY));
  } catch {
    run.seconds = 0;
  }
  render();
}
