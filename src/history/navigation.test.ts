import { beforeEach, describe, expect, it } from 'vitest';

import { isHistoryOnTop, openHistory, pushHistoryPath } from './navigation';

describe('History over a fan’s profile', () => {
  beforeEach(() => window.history.replaceState(null, '', '/'));

  it('stays over it on every page opened from there', () => {
    openHistory('/history/fan/6b27e1cda1ec77530ab751ed', { onTop: true });
    expect(isHistoryOnTop()).toBe(true);

    pushHistoryPath('/history/esc/2026');
    expect(isHistoryOnTop()).toBe(true);
  });

  it('keeps its own place when opened from anywhere else', () => {
    openHistory('/history/yours');
    expect(isHistoryOnTop()).toBe(false);
  });

  it('forgets it once History is left', () => {
    openHistory('/history/fan/6b27e1cda1ec77530ab751ed', { onTop: true });
    window.history.replaceState(null, '', '/');
    openHistory();
    expect(isHistoryOnTop()).toBe(false);
  });
});
