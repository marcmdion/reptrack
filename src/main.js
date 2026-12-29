import './styles/main.css';

import { registerSW } from 'virtual:pwa-register';
import { initAuth } from './features/auth.js';
import { initExercises, fetchUserExercises } from './features/exercises.js';
import { initLogging } from './features/logging.js';
import { initBodyweight, fetchBodyWeightStatus } from './features/bodyweight.js';
import { setupRealtimeListeners, initSessionNameListener, initHistorySearch } from './features/listeners.js';
import { initNavigation } from './features/navigation.js';
import { initCollapsibleSections } from './features/collapsible.js';
import { initPlan, loadProgramSettings } from './features/plan.js';
import { initTheme } from './features/theme.js';

initAuth(() => {
  setupRealtimeListeners();
  fetchUserExercises();
  fetchBodyWeightStatus();
  loadProgramSettings();
});

initExercises();
initLogging();
initBodyweight();
initNavigation();
initSessionNameListener();
initHistorySearch();
initCollapsibleSections();
initPlan();
initTheme();
document.querySelector('[data-target="view-flexibility"]')?.addEventListener(
  'click',
  () => {
    import('./features/mobility.js').then((m) => m.initMobility());
  },
  { once: true },
);

if (import.meta.env.DEV && new URLSearchParams(location.search).has('preview')) {
  import('./preview.js').then((m) => m.bootPreview());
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
