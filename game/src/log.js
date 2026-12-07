// Emberlight — the survey log.
// One job: keep the findings log (what the ship scanned, found and hauled)
// and hand it to the HUD. Newest first, capped so the panel stays readable.

export const LOG_MAX = 9;

export function makeLog() {
  return { entries: [] };
}

export function logAdd(log, text, kind = 'info') {
  log.entries.unshift({ text, kind, at: performance.now() });
  if (log.entries.length > LOG_MAX) log.entries.length = LOG_MAX;
}

export function logClear(log) {
  log.entries.length = 0;
}
