/**
 * One press-and-hold repeater. A second start replaces the timer.
 * tick() returning false stops the repeat (the control left the page).
 */
export function createHoldRepeat(schedule, { firstDelay = 400, minDelay = 70, factor = 0.72 } = {}) {
  let timer = null;
  let delay = firstDelay;
  let holding = false;
  const clear = () => {
    if (timer != null) schedule.clear(timer);
    timer = null;
  };
  return {
    get holding() {
      return holding;
    },
    start(tick) {
      clear();
      holding = true;
      delay = firstDelay;
      const step = () => {
        if (!holding) return;
        if (tick() === false) {
          holding = false;
          clear();
          return;
        }
        delay = Math.max(minDelay, Math.round(delay * factor));
        timer = schedule.set(step, delay);
      };
      timer = schedule.set(step, delay);
    },
    stop() {
      holding = false;
      clear();
    },
  };
}