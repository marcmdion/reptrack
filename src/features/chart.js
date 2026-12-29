import { cardioExercises, chartColors } from '../lib/constants.js';
import { chartDateIds, chartDateLabel, chartSpansYears, exerciseSelectKey, overviewChartItems, overviewWorkouts, shouldRebuildExerciseSelect } from '../lib/chartView.js';
import { normalizeExerciseName, uniqueCanonicalExerciseNames, workoutsForExercise } from '../lib/exerciseNames.js';
import { insightsSummary, latestBodyWeight, sessionDaysThisWeek, sessionsInLastWeeks } from '../lib/insightsView.js';
import { getLocalDateId } from '../lib/utils.js';
import { state } from '../lib/state.js';

let chartSelectWired = false;
let chartSelectKey = '';

// Read a theme color from CSS variables (see src/styles/main.css)
function themeColor(name, alpha = 1) {
  const rgb = getComputedStyle(document.documentElement).getPropertyValue(`--c-${name}`).trim().split(/\s+/).join(', ');
  return `rgba(${rgb}, ${alpha})`;
}

function lineColor(i) {
  return i === 0 ? themeColor('accent') : chartColors[i % chartColors.length];
}

function themedOptions(options) {
  options.plugins.legend.labels.color = themeColor('muted');
  Object.assign(options.plugins.tooltip, {
    backgroundColor: themeColor('surface'),
    titleColor: themeColor('fg'),
    bodyColor: themeColor('fg3'),
    borderColor: themeColor('ring'),
  });
  options.scales.y.grid.color = themeColor('line-soft');
  options.scales.x.ticks = { ...options.scales.x.ticks, color: themeColor('subtle') };
  options.scales.y.ticks = { ...options.scales.y.ticks, color: themeColor('subtle') };
  return options;
}

// Re-color an existing chart after the theme changes
export function applyChartTheme() {
  const chart = state.chartInstance;
  if (!chart) return;
  themedOptions(chart.options);
  chart.data.datasets.forEach((ds, i) => {
    ds.borderColor = ds.label === 'Body Weight' ? themeColor('faint') : lineColor(i);
  });
  chart.update();
}

function initChart() {
  const Chart = state.chartModule;
  const ctx = document.getElementById('progressChart').getContext('2d');
  Chart.defaults.color = themeColor('subtle');
  Chart.defaults.font.family = 'Inter';
  state.chartInstance = new Chart(ctx, {
    type: 'line',
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'bottom',
          labels: { boxWidth: 8, font: { size: 12 } },
        },
        tooltip: {
          mode: 'index',
          intersect: false,
          borderWidth: 1,
        },
      },
      scales: {
        y: { border: { display: false }, grid: { drawBorder: false }, grace: '8%' },
        x: { border: { display: false }, grid: { display: false } },
      },
    },
  });  applyChartTheme();
}

function wireChartSelect() {
  if (chartSelectWired) return;
  chartSelectWired = true;
  document.getElementById('chart-exercise-select').addEventListener('change', (e) => renderChart(e.target.value));
}

export async function ensureChartReady() {
  if (!state.chartModule) {
    const chartModule = await import('chart.js/auto');
    state.chartModule = chartModule.default;
  }
  if (!state.chartInstance) {
    initChart();
    wireChartSelect();
    if (state.allWorkoutsCache.length) {
      const exerciseSelect = document.getElementById('chart-exercise-select');
      renderChart(exerciseSelect.value || 'All');
    }
  }
  return state.chartInstance;
}

export function updateInsightsSummary() {
  const el = document.getElementById('insights-summary');
  if (!el) return;
  const last = latestBodyWeight(state.bodyweightCache);
  const todayId = getLocalDateId();
  el.textContent = insightsSummary({
    sessionCount: sessionDaysThisWeek(state.workoutsCache, todayId),
    recentCount: sessionsInLastWeeks(state.workoutsCache, todayId, 4),
    lastBodyWeight: last?.weight ?? null,
  });
}

export function updateChartData(workouts) {
  state.allWorkoutsCache = workouts;
  updateInsightsSummary();
  const exercises = uniqueCanonicalExerciseNames(workouts);
  const exerciseSelect = document.getElementById('chart-exercise-select');
  const previousSel = exerciseSelect.value;
  const nextKey = exerciseSelectKey(exercises);

  if (shouldRebuildExerciseSelect(chartSelectKey, nextKey)) {
    chartSelectKey = nextKey;
    exerciseSelect.innerHTML = '<option value="All">Overview</option><option value="Body Weight">Body Weight</option>';
    exercises.forEach((ex) => {
      const opt = document.createElement('option');
      opt.value = ex;
      opt.textContent = ex;
      exerciseSelect.appendChild(opt);
    });
  }

  const previousCanon =
    previousSel && previousSel !== 'All' && previousSel !== 'Body Weight'
      ? normalizeExerciseName(previousSel)
      : previousSel;
  if (previousSel && (previousSel === 'All' || previousSel === 'Body Weight' || exercises.includes(previousCanon))) {
    exerciseSelect.value = previousCanon === previousSel ? previousSel : previousCanon;
  } else if (!state.chartDefaultApplied && workouts.length > 0) {
    exerciseSelect.value = 'All';
    state.chartDefaultApplied = true;
  } else if (!exerciseSelect.value) {
    exerciseSelect.value = 'All';
  }

  renderChart(exerciseSelect.value);
}

export function renderChart(targetExercise) {
  if (!state.chartInstance) return;
  const emptyState = document.getElementById('chart-empty-state');
  const overview = overviewWorkouts(state.allWorkoutsCache);
  const relData =
    targetExercise === 'All'
      ? overviewChartItems(state.allWorkoutsCache, state.bodyweightCache)
      : targetExercise === 'Body Weight'
        ? state.bodyweightCache
        : workoutsForExercise(state.allWorkoutsCache, targetExercise);

  if (relData.length === 0) {
    state.chartInstance.data.labels = [];
    state.chartInstance.data.datasets = [];
    state.chartInstance.update();
    emptyState?.classList.remove('hidden');
    const copy = document.getElementById('chart-empty-copy');
    if (copy) {
      copy.textContent =
        targetExercise === 'Body Weight'
          ? 'Log body weight to see the trend.'
          : 'Log workouts to see your progress chart.';
    }
    ['stat-est-1rm', 'stat-max-weight', 'stat-total-volume', 'stat-total-reps'].forEach(
      (id) => (document.getElementById(id).textContent = '-'),
    );
    return;
  }

  emptyState?.classList.add('hidden');

  const dateIds = chartDateIds(relData);
  const includeYear = chartSpansYears(dateIds);
  const sortedLabels = dateIds.map((id) => chartDateLabel(id, includeYear));
  const labelOf = (stamp) => chartDateLabel(getLocalDateId(stamp.toDate()), includeYear);
  const datasets = [];

  if (targetExercise !== 'Body Weight') {
    const exList =
      targetExercise === 'All' ? uniqueCanonicalExerciseNames(overview) : [normalizeExerciseName(targetExercise)];
    exList.forEach((ex, i) => {
      const map = {};
      workoutsForExercise(state.allWorkoutsCache, ex)
        .filter((w) => w.timestamp)
        .forEach((w) => {
          const d = labelOf(w.timestamp);
          const v = w.weight === 'BW' ? null : parseFloat(w.weight);
          if (v !== null && (!map[d] || v > map[d])) map[d] = v;
        });
      datasets.push({
        label: ex,
        data: sortedLabels.map((l) => map[l] || null),
        borderColor: lineColor(i),
        borderWidth: 2,
        tension: 0.4,
        pointRadius: 3,
        pointHoverRadius: 6,
        spanGaps: true,
      });
    });
  }

  if (targetExercise === 'Body Weight') {
    const map = {};
    state.bodyweightCache.forEach((bw) => {
      if (bw.timestamp)
        map[labelOf(bw.timestamp)] = bw.weight;
    });
    datasets.push({
      label: 'Body Weight',
      data: sortedLabels.map((l) => map[l] || null),
      borderColor: themeColor('faint'),
      borderDash: [5, 5],
      borderWidth: 2,
      tension: 0.4,
      pointRadius: 3,
      pointHoverRadius: 6,
      spanGaps: true,
    });
  }

  state.chartInstance.data.labels = sortedLabels;
  state.chartInstance.data.datasets = datasets;
  state.chartInstance.update();

  if (targetExercise === 'All' || targetExercise === 'Body Weight') {
    const todayId = getLocalDateId();
    const last = latestBodyWeight(state.bodyweightCache);
    document.querySelector('#stat-est-1rm').previousElementSibling.textContent = 'This Week';
    document.getElementById('stat-est-1rm').textContent = String(sessionDaysThisWeek(state.workoutsCache, todayId));
    document.getElementById('stat-est-1rm').classList.add('text-accent');
    document.getElementById('stat-est-1rm').classList.remove('text-fg');
    document.querySelector('#stat-max-weight').previousElementSibling.textContent =
      targetExercise === 'Body Weight' ? 'Current Weight' : '4 Weeks';
    document.getElementById('stat-max-weight').textContent =
      targetExercise === 'Body Weight'
        ? last?.weight != null
          ? `${last.weight}kg`
          : '-'
        : String(sessionsInLastWeeks(state.workoutsCache, todayId, 4));
    document.querySelector('#stat-total-volume').previousElementSibling.textContent = 'Body Weight';
    document.getElementById('stat-total-volume').textContent = last?.weight != null ? `${last.weight}kg` : '-';
    document.querySelector('#stat-total-reps').previousElementSibling.textContent = 'Lifts';
    document.getElementById('stat-total-reps').textContent = String(uniqueCanonicalExerciseNames(overview).length);
    if (targetExercise === 'Body Weight') {
      const previous = [...state.bodyweightCache]
        .filter((entry) => entry?.timestamp)
        .sort((a, b) => b.timestamp.toDate() - a.timestamp.toDate())[1];
      document.querySelector('#stat-est-1rm').previousElementSibling.textContent = 'Previous';
      document.getElementById('stat-est-1rm').textContent = previous?.weight != null ? `${previous.weight}kg` : '-';
      document.getElementById('stat-est-1rm').classList.remove('text-accent');
      document.getElementById('stat-est-1rm').classList.add('text-fg');
      document.querySelector('#stat-total-volume').previousElementSibling.textContent = 'Change';
      document.getElementById('stat-total-volume').textContent =
        last?.weight != null && previous?.weight != null ? `${(last.weight - previous.weight).toFixed(1)}kg` : '-';
      document.querySelector('#stat-total-reps').previousElementSibling.textContent = 'Entries';
      document.getElementById('stat-total-reps').textContent = String(state.bodyweightCache.length);
    }
  } else {
    let maxW = 0;
    let best1RM = 0;
    let vol = 0;
    let reps = 0;
    const isCardio = cardioExercises.includes(targetExercise);
    workoutsForExercise(state.allWorkoutsCache, targetExercise).forEach((w) => {
        const weight = w.weight === 'BW' ? 0 : parseFloat(w.weight);
        const r = w.reps || 0;
        const s = w.setCount || 1;
        if (weight > maxW) maxW = weight;
        if (!isCardio && w.weight !== 'BW') {
          const est = weight * (1 + r / 30);
          if (est > best1RM) best1RM = est;
          vol += weight * r * s;
          reps += r * s;
        }
      });
    if (isCardio) {
      const sessions = workoutsForExercise(state.allWorkoutsCache, targetExercise);
      const totalMins = sessions.reduce((sum, w) => sum + (parseFloat(w.weight) || 0), 0);
      document.querySelector('#stat-est-1rm').previousElementSibling.textContent = 'Sessions';
      document.getElementById('stat-est-1rm').textContent = String(sessions.length);
      document.getElementById('stat-est-1rm').classList.add('text-accent');
      document.getElementById('stat-est-1rm').classList.remove('text-fg');
      document.querySelector('#stat-max-weight').previousElementSibling.textContent = 'Longest';
      document.getElementById('stat-max-weight').textContent = `${maxW} min`;
      document.querySelector('#stat-total-volume').previousElementSibling.textContent = 'Total';
      document.getElementById('stat-total-volume').textContent = `${totalMins} min`;
      document.querySelector('#stat-total-reps').previousElementSibling.textContent = 'Last';
      const lastCardio = sessions[0];
      document.getElementById('stat-total-reps').textContent = lastCardio ? `${lastCardio.weight} min` : '-';
    } else {
      document.querySelector('#stat-est-1rm').previousElementSibling.textContent = 'Est. 1RM';
      document.querySelector('#stat-total-volume').previousElementSibling.textContent = 'Volume (kg)';
      document.querySelector('#stat-total-reps').previousElementSibling.textContent = 'Total Reps';
      document.querySelector('#stat-max-weight').previousElementSibling.textContent = 'Peak Load';
      document.getElementById('stat-est-1rm').textContent = `${Math.round(best1RM)}kg`;
      document.getElementById('stat-est-1rm').classList.add('text-accent');
      document.getElementById('stat-est-1rm').classList.remove('text-fg');
      document.getElementById('stat-max-weight').textContent = `${maxW}kg`;
      document.getElementById('stat-total-volume').textContent = vol > 1000 ? `${(vol / 1000).toFixed(1)}k` : `${vol}`;
      document.getElementById('stat-total-reps').textContent = reps;
    }
  }
}
