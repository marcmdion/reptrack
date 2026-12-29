const ALLOWED = new Set([30, 45, 60, 90]);

/** Last mobility hold length, or 0 when nothing usable was stored. */
export function storedMobilitySeconds(raw) {
  const n = Number(raw);
  return ALLOWED.has(n) ? n : 0;
}
