import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../styles/main.css', import.meta.url), 'utf8');

function tokens(block) {
  const out = {};
  for (const match of block.matchAll(/--c-([a-z0-9-]+):\s*(\d+)\s+(\d+)\s+(\d+)/g)) {
    out[match[1]] = [Number(match[2]), Number(match[3]), Number(match[4])];
  }
  return out;
}

function themeBlock(name) {
  if (name === 'dark') {
    const start = css.indexOf(':root {');
    return css.slice(start, css.indexOf('}', start));
  }
  const start = css.indexOf(`:root[data-theme='${name}']`);
  return css.slice(start, css.indexOf('}', start));
}

function lin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function lum([r, g, b]) {
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a, b) {
  const L1 = lum(a);
  const L2 = lum(b);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('theme body-text contrast', () => {
  for (const theme of ['dark', 'stone', 'japandi']) {
    it(`${theme} keeps body text at least 4.5:1 on bg, surface, and input`, () => {
      const t = tokens(themeBlock(theme));
      for (const fg of ['fg', 'fg2', 'fg3', 'muted', 'subtle', 'accent', 'warn', 'info']) {
        for (const bg of ['bg', 'surface', 'input']) {
          expect(contrast(t[fg], t[bg]), `${theme} ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }
});
