import { state } from '../lib/state.js';
import { deleteUserDoc, setUserDoc } from '../lib/writes.js';
import { getLocalDateId } from '../lib/utils.js';

export function getSelectedLogDateId() {
  const dateInput = document.getElementById('input-date');
  if (dateInput?.value) return dateInput.value;
  return getLocalDateId();
}

export function syncSessionNameInput() {
  const input = document.getElementById('today-session-name');
  if (!input) return;
  const dateId = getSelectedLogDateId();
  input.value = state.sessionsCache[dateId] || '';
  input.placeholder = 'Name this session...';
}

export async function saveSessionName(dateId, rawName) {
  if (!state.currentUser) return;
  const val = rawName.trim();

  if (val && val !== dateId) {
    await setUserDoc('sessions', dateId, { name: val, dateId }, { merge: true });
    state.sessionsCache[dateId] = val;
  } else {
    await deleteUserDoc('sessions', dateId);
    delete state.sessionsCache[dateId];
  }
}
