import { state } from '../lib/state.js';
import {
  cancelRestAlarmInServiceWorker,
  canPromptRestNotifications,
  requestRestNotificationPermission,
  restNotificationsEnabled,
  syncRestAlarmToServiceWorker,
} from '../lib/restAlarmSw.js';
import { armSoftBeep, confirmSoftBeep, disarmSoftBeep } from '../lib/softBeep.js';
import { restFromStorageEvent, resumeRest, shouldStartPreset } from '../lib/restControl.js';
import { timerRemainingSeconds } from '../lib/utils.js';
async function loadChart() {
  return import('./chart.js');
}

async function maybeNotifyRestComplete() {
  if (!restNotificationsEnabled()) return;
  if (document.visibilityState === 'visible') return;
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg?.active) return;
    new Notification('Rest complete', {
      body: 'Ready for your next set',
      tag: 'reptrack-rest',
      renotify: true,
      silent: true,
    });
  } catch {
    // Notifications unavailable
  }
}

function updateRestNotifyUi() {
  const btn = document.getElementById('timer-notify-enable');
  if (!btn) return;
  if (canPromptRestNotifications()) {
    btn.classList.remove('hidden');
  } else {
    btn.classList.add('hidden');
  }
}

let rT = null;
let rEndsAt = 0;
let restRunning = false;
let restTotalSeconds = 0;
let wallRestTimeout = null;
let finishHide = null;
let pointerDownOnStop = false;
let restAnnounced = null;
const FINISH_MS = 4000;
const REST_KEY = 'reptrack-rest';

function readSavedRest() {
  try {
    return JSON.parse(localStorage.getItem(REST_KEY) || 'null');
  } catch {
    return null;
  }
}

function writeSavedRest(value) {
  try {
    if (!value) localStorage.removeItem(REST_KEY);
    else localStorage.setItem(REST_KEY, JSON.stringify(value));
  } catch {
    // Private mode can reject storage. The in-memory timer still runs.
  }
}

function clearRestWallClock() {
  if (wallRestTimeout != null) {
    clearTimeout(wallRestTimeout);
    wallRestTimeout = null;
  }
}

function clockText(seconds) {
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}

function announceRest(text) {
  if (restAnnounced === text) return;
  restAnnounced = text;
  const live = document.getElementById('rest-bar-live');
  if (live) live.textContent = text;
}

function setRestBar(mode, seconds = 0) {
  const bar = document.getElementById('rest-bar');
  const time = document.getElementById('rest-bar-time');
  const label = document.getElementById('rest-bar-label');
  const progress = document.getElementById('rest-bar-progress');
  if (!bar) return;
  const show = mode !== 'hidden';
  bar.classList.toggle('hidden', !show);
  bar.classList.toggle('rest-done', mode === 'done');
  document.body.classList.toggle('rest-open', show);
  if (label) label.textContent = mode === 'done' ? 'Go' : 'Rest';
  const stop = document.getElementById('rest-bar-stop');
  if (stop) stop.textContent = mode === 'done' ? 'Done' : 'Stop';
  if (time) time.textContent = clockText(seconds);
  if (mode === 'done') announceRest('Rest complete');
  else announceRest('');
  if (progress) {
    const fraction = mode === 'running' && restTotalSeconds
      ? Math.max(0, Math.min(1, seconds / restTotalSeconds))
      : mode === 'done' ? 1 : 0;
    progress.style.width = `${fraction * 100}%`;
  }
}

function updateRT() {
  const d = document.getElementById('timer-display');
  const c = document.getElementById('timer-cancel');
  const rRem = restRunning ? timerRemainingSeconds(rEndsAt) : 0;
  if (d) {
    d.textContent = clockText(rRem);
    d.className = restRunning
      ? `text-xl font-mono text-accent ${rRem <= 5 ? 'animate-pulse' : ''}`
      : 'text-xl font-mono text-muted';
  }
  if (c) c.classList.toggle('hidden', !restRunning);
  if (restRunning) setRestBar('running', rRem);
}

function onRTTick() {
  updateRT();
  if (restRunning && timerRemainingSeconds(rEndsAt) <= 0) completeRestTimer();
}

function scheduleWall() {
  clearRestWallClock();
  wallRestTimeout = setTimeout(completeRestTimer, Math.max(0, rEndsAt - Date.now()));
}

function completeRestTimer() {
  if (!restRunning) return;
  restRunning = false;
  clearInterval(rT);
  rT = null;
  clearRestWallClock();
  rEndsAt = 0;
  void cancelRestAlarmInServiceWorker();
  confirmSoftBeep();
  navigator.vibrate?.([200, 100, 200]);
  void maybeNotifyRestComplete();
  updateRT();
  showRestCompleteFlash();
}

/** Green flash above the nav. This is the rest-finished signal on iPhone. */
export function showRestCompleteFlash() {
  if (finishHide) clearTimeout(finishHide);
  setRestBar('done', 0);
  const d = document.getElementById('timer-display');
  if (d) d.className = 'text-xl font-mono text-accent animate-pulse';
  finishHide = setTimeout(() => {
    finishHide = null;
    if (!restRunning) {
      writeSavedRest(null);
      setRestBar('hidden');
      const display = document.getElementById('timer-display');
      if (display) display.className = 'text-xl font-mono text-muted';
    }
  }, FINISH_MS);
}

/** Start a rest from a preset or from logging a set. Does not go through a button click. */
export function startRest(seconds, resume) {
  const resumed = resume && Number.isFinite(resume.endsAt) ? resume : null;
  const n = resumed ? timerRemainingSeconds(resumed.endsAt) : Number(seconds);
  if (!Number.isFinite(n) || n <= 0) return;
  clearInterval(rT);
  clearRestWallClock();
  if (finishHide) {
    clearTimeout(finishHide);
    finishHide = null;
  }
  restRunning = false;
  disarmSoftBeep();
  void cancelRestAlarmInServiceWorker();

  restTotalSeconds = resumed && resumed.totalSeconds > 0 ? resumed.totalSeconds : n;
  rEndsAt = resumed ? resumed.endsAt : Date.now() + n * 1000;
  restRunning = true;
  writeSavedRest({ endsAt: rEndsAt, totalSeconds: restTotalSeconds });

  armSoftBeep();
  scheduleWall();
  void syncRestAlarmToServiceWorker(rEndsAt);

  updateRT();
  rT = setInterval(onRTTick, 250);
}

/** Stop, or dismiss a finished flash. Never starts the 90s preset. */
export function stopRest() {
  restRunning = false;
  clearInterval(rT);
  rT = null;
  clearRestWallClock();
  if (finishHide) {
    clearTimeout(finishHide);
    finishHide = null;
  }
  rEndsAt = 0;
  writeSavedRest(null);
  disarmSoftBeep();
  void cancelRestAlarmInServiceWorker();
  setRestBar('hidden');
  updateRT();
}

export function initNavigation() {
  document.querySelectorAll('.nav-link').forEach((link) => {
    link.addEventListener('click', async () => {
      document.querySelectorAll('.nav-link').forEach((l) => {
        l.classList.remove('active');
        l.removeAttribute('aria-current');
      });
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
      document.getElementById('toast-root')?.replaceChildren();
      window.scrollTo(0, 0);
      document.querySelectorAll('.view-section').forEach((v) => {
        v.classList.add('hidden');
        v.classList.remove('animate-fade-in');
        if (v.id === link.dataset.target) {
          v.classList.remove('hidden');
          v.classList.add('animate-fade-in');
        }
      });
      if (link.dataset.target === 'view-progress') {
        const chart = await loadChart();
        chart.updateInsightsSummary();
        chart.updateChartData(state.workoutsCache);
        await chart.ensureChartReady();
        if (state.chartInstance) state.chartInstance.resize();
      }
    });
  });

  document.querySelectorAll('.timer-btn').forEach((b) =>
    b.addEventListener('click', (e) => {
      const seconds = parseInt(e.currentTarget.dataset.time, 10);
      if (!shouldStartPreset(pointerDownOnStop, seconds)) return;
      startRest(seconds);
    }),
  );
  document.getElementById('timer-cancel')?.addEventListener('click', (e) => {
    e.preventDefault();
    stopRest();
  });
  document.getElementById('rest-bar-stop')?.addEventListener('click', (e) => {
    e.preventDefault();
    stopRest();
  });

  document.getElementById('timer-notify-enable')?.addEventListener('click', async () => {
    const result = await requestRestNotificationPermission();
    updateRestNotifyUi();
    if (result === 'granted') {
      const reg = await navigator.serviceWorker?.ready;
      await reg?.showNotification('Rest alerts enabled', {
        body: 'You will get a notification when rest ends if audio is blocked.',
        tag: 'reptrack-rest-setup',
        silent: true,
      });
    }
  });

  document.addEventListener('pointerdown', (e) => {
    pointerDownOnStop = !!e.target.closest?.('#timer-cancel, #rest-bar-stop');
  }, true);
  document.addEventListener('click', () => {
    pointerDownOnStop = false;
  });

  const onForeground = () => {
    if (document.visibilityState === 'hidden' || !restRunning) return;
    scheduleWall();
    onRTTick();
  };
  document.addEventListener('visibilitychange', onForeground);
  window.addEventListener('pageshow', onForeground);

  applySavedRest(resumeRest(readSavedRest()));

  window.addEventListener('storage', (event) => {
    if (event.key !== REST_KEY) return;
    applySavedRest(restFromStorageEvent(event.newValue));
  });

  updateRestNotifyUi();
}

function applySavedRest(saved) {
  if (saved.action === 'resume') startRest(0, saved);
  else if (saved.action === 'done') {
    writeSavedRest(null);
    showRestCompleteFlash();
  } else {
    if (restRunning || finishHide) stopRest();
    else writeSavedRest(null);
  }
}
