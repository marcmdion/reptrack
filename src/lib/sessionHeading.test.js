import { describe, expect, it } from 'vitest';
import { sessionHeading } from './sessionHeading.js';

const dateLabel = 'Tue, Dec 8, 2026';

describe('sessionHeading', () => {
  it('uses the date once when the session has no name and no program day', () => {
    expect(sessionHeading({ name: '', programLabel: '', dateLabel })).toEqual({
      title: dateLabel,
      dateLabel: '',
    });
  });

  it('uses the program day as the title and keeps the date above it', () => {
    expect(sessionHeading({ name: '', programLabel: 'Lower A', dateLabel })).toEqual({
      title: 'Lower A',
      dateLabel,
    });
  });

  it('keeps a custom name', () => {
    expect(sessionHeading({ name: 'Easy spin', programLabel: 'Lower A', dateLabel })).toEqual({
      title: 'Easy spin',
      dateLabel,
    });
  });
});
