import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import { app } from './firebase.js';

// Offline cache so a set can be logged when gym wifi drops. The SDK falls back
// to memory if IndexedDB is missing (private mode, unsupported browser).
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
