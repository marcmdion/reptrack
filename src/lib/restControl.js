/**
 * A preset button starts a rest only when the finger went down on that button.
 * Stop on a finished timer hides the bar; the click must not fall through and start 90s.
 */
export function shouldStartPreset(pointerDownOnStop, seconds) {
  if (pointerDownOnStop) return false;
  const n = Number(seconds);
  return Number.isFinite(n) && n > 0;
}

/**
 * What to do with a rest saved before the page closed.
 * `done` covers the short green flash. Anything older is dropped.
 */
export function resumeRest(saved, now = Date.now(), finishMs = 4000) {
  const endsAt = Number(saved?.endsAt);
  const totalSeconds = Number(saved?.totalSeconds);
  if (!Number.isFinite(endsAt) || !Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return { action: 'clear' };
  }
  const remaining = endsAt - now;
  if (remaining > totalSeconds * 1000 + 5000) return { action: 'clear' };
  if (remaining > 0) return { action: 'resume', endsAt, totalSeconds };
  if (-remaining < finishMs) return { action: 'done' };
  return { action: 'clear' };
}

/** The silent rest notification is only for when no window is on screen. */
export function shouldShowRestNotification(clients) {
  return !(clients || []).some((client) => client?.visibilityState === 'visible');
}

/** Apply a rest another tab wrote to localStorage. */
export function restFromStorageEvent(raw, now = Date.now()) {
  if (raw == null || raw === '') return { action: 'clear' };
  try {
    return resumeRest(JSON.parse(raw), now);
  } catch {
    return { action: 'clear' };
  }
}
