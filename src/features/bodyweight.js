import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../lib/firestore.js';
import { state } from '../lib/state.js';
import { addUserDoc, updateUserDoc } from '../lib/writes.js';
import { isPreviewSession } from '../lib/previewMode.js';
import { getLocalDateId, latestEntryOnDate, showToast } from '../lib/utils.js';

const btnSaveBW = document.getElementById('btn-save-bw');
const inputBW = document.getElementById('input-bodyweight');
const dateInput = document.getElementById('input-date');
const statusLabel = document.getElementById('bw-status-label');
const display = document.getElementById('last-bw-display');

function setBwUi({ statusText, valueText }) {
  if (statusLabel) statusLabel.textContent = statusText;
  if (display) display.textContent = valueText;
}

export async function fetchBodyWeightStatus() {
  if (!state.currentUser) return;
  const icon = btnSaveBW.querySelector('i');
  const selectedDateId = dateInput.value;
  const isToday = selectedDateId === getLocalDateId();

  try {
    let entries = state.bodyweightCache;
    if (!entries.length) {
      const snap = await getDocs(
        query(collection(db, 'users', state.currentUser.uid, 'bodyweight'), orderBy('timestamp', 'desc')),
      );
      entries = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    const match = latestEntryOnDate(entries, selectedDateId);
    if (match) {
      state.todayBWDocId = match.id;
      inputBW.value = match.weight;
      setBwUi({
        statusText: isToday ? 'Logged today' : 'Logged this session',
        valueText: `${inputBW.value} kg`,
      });
      inputBW.disabled = true;
      icon.className = 'fa-solid fa-pen text-muted';
      btnSaveBW.title = 'Edit body weight';
      btnSaveBW.disabled = false;
    } else {
      state.todayBWDocId = null;
      inputBW.disabled = false;
      icon.className = 'fa-solid fa-check';
      btnSaveBW.title = 'Save body weight';
      btnSaveBW.disabled = false;
      const last = entries[0];
      if (last) {
        inputBW.value = last.weight;
        setBwUi({
          statusText: isToday ? 'Last recorded' : 'Not logged this session',
          valueText: `${inputBW.value} kg`,
        });
      } else {
        setBwUi({
          statusText: isToday ? 'Not logged today' : 'Not logged this session',
          valueText: '—',
        });
        inputBW.value = '';
      }
    }
  } catch {
    // preserve legacy silent catch
  }
}

export function initBodyweight() {
  dateInput.addEventListener('change', fetchBodyWeightStatus);

  btnSaveBW.addEventListener('click', async () => {
    const icon = btnSaveBW.querySelector('i');
    if (state.todayBWDocId && inputBW.disabled) {
      inputBW.disabled = false;
      inputBW.focus();
      icon.className = 'fa-solid fa-check';
      btnSaveBW.title = 'Save body weight';
      return;
    }

    let weight = parseFloat(inputBW.value);
    if (weight < 0 || !weight || !state.currentUser) return;
    weight = parseFloat(weight.toFixed(1));

    const [y, m, d] = dateInput.value.split('-').map(Number);
    const logDate = new Date(y, m - 1, d, 12, 0, 0);
    const isToday = dateInput.value === getLocalDateId();

    btnSaveBW.disabled = true;

    try {
      if (state.todayBWDocId)
        await updateUserDoc('bodyweight', state.todayBWDocId, { weight });
      else {
        const docRef = await addUserDoc('bodyweight', {
          weight,
          timestamp: logDate,
          dateStr: logDate.toLocaleDateString(),
        });
        state.todayBWDocId = docRef.id;
      }
      if (isPreviewSession()) fetchBodyWeightStatus();
      setBwUi({
        statusText: isToday ? 'Logged today' : 'Logged this session',
        valueText: `${weight} kg`,
      });
      inputBW.disabled = true;
      icon.className = 'fa-solid fa-pen text-muted';
      btnSaveBW.title = 'Edit body weight';
      showToast(`Saved: ${weight}kg`);
    } catch {
      showToast('Error saving', true);
    } finally {
      btnSaveBW.disabled = false;
    }
  });
}
