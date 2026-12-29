import { addDoc, collection, deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from './firestore.js';
import { isPreviewSession } from './previewMode.js';
import { state } from './state.js';

let previewSeq = 0;

function stamp(data) {
  if (data?.timestamp instanceof Date) return { toDate: () => data.timestamp };
  return data?.timestamp;
}

function previewRow(col, id, data) {
  return {
    id,
    type: col === 'bodyweight' ? 'bodyweight' : 'workout',
    ...data,
    timestamp: stamp(data),
  };
}

export async function addUserDoc(col, data) {
  if (isPreviewSession()) {
    const id = `preview-${++previewSeq}`;
    const row = previewRow(col, id, data);
    if (col === 'bodyweight') state.bodyweightCache = [row, ...state.bodyweightCache];
    else state.workoutsCache = [row, ...state.workoutsCache];
    return { id };
  }
  return addDoc(collection(db, 'users', state.currentUser.uid, col), data);
}

export async function updateUserDoc(col, id, data) {
  if (isPreviewSession()) {
    const cache = col === 'bodyweight' ? state.bodyweightCache : state.workoutsCache;
    const row = cache.find((item) => item.id === id);
    if (row) Object.assign(row, data);
    return;
  }
  await updateDoc(doc(db, 'users', state.currentUser.uid, col, id), data);
}

export async function deleteUserDoc(col, id) {
  if (isPreviewSession()) {
    if (col === 'bodyweight') state.bodyweightCache = state.bodyweightCache.filter((item) => item.id !== id);
    else if (col === 'sessions') delete state.sessionsCache[id];
    else state.workoutsCache = state.workoutsCache.filter((item) => item.id !== id);
    return;
  }
  await deleteDoc(doc(db, 'users', state.currentUser.uid, col, id));
}

export async function setUserDoc(col, id, data, options) {
  if (isPreviewSession()) {
    if (col === 'sessions') {
      if (data?.name) state.sessionsCache[id] = data.name;
      else delete state.sessionsCache[id];
    }
    return;
  }
  await setDoc(doc(db, 'users', state.currentUser.uid, col, id), data, options);
}
