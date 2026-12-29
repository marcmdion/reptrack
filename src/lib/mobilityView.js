const ALLOWED = new Set([30, 45, 60, 90]);

/** Last mobility hold length, or 0 when nothing usable was stored. */
export function storedMobilitySeconds(raw) {
  const n = Number(raw);
  return ALLOWED.has(n) ? n : 0;
}

/** Next routine index, or null when this was the last exercise. */
export function nextMobilityIndex(index, length) {
  const next = Number(index) + 1;
  return next >= 0 && next < length ? next : null;
}

/** Changing the hold length mid-routine stays on the current exercise. */
export function mobilityStartIndex(running, index) {
  return running && index >= 0 ? index : 0;
}

/** Previous routine index, or null when this is the first exercise. */
export function previousMobilityIndex(index) {
  const prev = Number(index) - 1;
  return prev >= 0 ? prev : null;
}
