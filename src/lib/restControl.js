/**
 * A preset button starts a rest only when the finger went down on that button.
 * Stop on a finished timer hides the bar; the click must not fall through and start 90s.
 */
export function shouldStartPreset(pointerDownOnStop, seconds) {
  if (pointerDownOnStop) return false;
  const n = Number(seconds);
  return Number.isFinite(n) && n > 0;
}
