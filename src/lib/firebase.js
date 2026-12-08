import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCHuTKvBK0R6poomtYMVtbqiamKbsoHX6o',
  authDomain: 'md-reptrack.firebaseapp.com',
  projectId: 'md-reptrack',
  storageBucket: 'md-reptrack.firebasestorage.app',
  messagingSenderId: '196897655189',
  appId: '1:196897655189:web:22859f09e3ce8db015ce9c',
  measurementId: 'G-W271BRRRDE',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
// Offline cache so a set can be logged when gym wifi drops. The SDK falls back
// to memory if IndexedDB is missing (private mode, unsupported browser).
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
