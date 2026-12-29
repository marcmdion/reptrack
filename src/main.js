import './styles/main.css';

import { registerSW } from 'virtual:pwa-register';
import { initAuth } from './features/auth.js';
import { initNavigation } from './features/navigation.js';
import { initCollapsibleSections } from './features/collapsible.js';
import { initTheme } from './features/theme.js';

let dataReady;

function loadDataModules() {
  dataReady ??= Promise.all([
    import('./features/exercises.js'),
    import('./features/logging.js'),
    import('./features/bodyweight.js'),
    import('./features/listeners.js'),
    import('./features/plan.js'),
  ]).then(([exercises, logging, bodyweight, listeners, plan]) => {
    exercises.initExercises();
    logging.initLogging();
    bodyweight.initBodyweight();
    listeners.initSessionNameListener();
    listeners.initHistorySearch();
    plan.initPlan();
    return { exercises, bodyweight, listeners, plan };
  });
  return dataReady;
}

initAuth(async () => {
  const { exercises, bodyweight, listeners, plan } = await loadDataModules();
  listeners.setupRealtimeListeners();
  exercises.fetchUserExercises();
  bodyweight.fetchBodyWeightStatus();
  plan.loadProgramSettings();
});

initNavigation();
initCollapsibleSections();
initTheme();
document.querySelector('[data-target="view-flexibility"]')?.addEventListener(
  'click',
  () => {
    import('./features/mobility.js').then((m) => m.initMobility());
  },
  { once: true },
);

if (import.meta.env.DEV && new URLSearchParams(location.search).has('preview')) {
  loadDataModules().then(() => import('./preview.js').then((m) => m.bootPreview()));
} else {
  // Paint the sign-in screen first, then fetch the Firestore modules.
  requestAnimationFrame(() => {
    void loadDataModules();
  });
}

registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = () => {
      if (document.body.classList.contains('rest-open')) return;
      registration.update().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    check();
  },
});
