import { describe, expect, it } from 'vitest';
import { createHoldRepeat, holdSchedule } from './holdRepeat.js';

function manualSchedule() {
  let id = 0;
  const timers = new Map();
  return {
    timers,
    schedule: {
      set(fn) {
        const handle = ++id;
        timers.set(handle, fn);
        return handle;
      },
      clear(handle) {
        timers.delete(handle);
      },
    },
    fireNext() {
      const next = timers.entries().next().value;
      if (!next) return false;
      const [handle, fn] = next;
      timers.delete(handle);
      fn();
      return true;
    },
  };
}

describe('createHoldRepeat', () => {
  it('keeps a single timer when the press starts again', () => {
    const clock = manualSchedule();
    const hold = createHoldRepeat(clock.schedule);
    let ticks = 0;
    hold.start(() => {
      ticks += 1;
    });
    hold.start(() => {
      ticks += 1;
    });
    expect(clock.timers.size).toBe(1);
    clock.fireNext();
    expect(ticks).toBe(1);
    expect(clock.timers.size).toBe(1);
    hold.stop();
    expect(clock.timers.size).toBe(0);
    expect(clock.fireNext()).toBe(false);
  });

  it('stops repeating when the control is gone', () => {
    const clock = manualSchedule();
    const hold = createHoldRepeat(clock.schedule);
    let ticks = 0;
    hold.start(() => {
      ticks += 1;
      return false;
    });
    clock.fireNext();
    expect(ticks).toBe(1);
    expect(hold.holding).toBe(false);
    expect(clock.timers.size).toBe(0);
  });

  it('lets a second tap start and stop after the first tap releases', () => {
    const original = globalThis.clearTimeout;
    globalThis.clearTimeout = function browserClearTimeout(id) {
      if (this != null && this !== globalThis) throw new TypeError('Illegal invocation');
      return original(id);
    };
    try {
      const hold = createHoldRepeat(holdSchedule);
      hold.start(() => {});
      expect(() => hold.stop()).not.toThrow();
      hold.start(() => {});
      expect(() => hold.stop()).not.toThrow();
      expect(hold.holding).toBe(false);
    } finally {
      globalThis.clearTimeout = original;
    }
  });
});