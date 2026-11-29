import { describe, expect, it } from 'vitest';

import { shouldReloadForChunkError } from './chunkReloadGuard';

const now = 1_795_521_308_631;

describe('shouldReloadForChunkError', () => {
  it('reloads when nothing was saved', () => {
    expect(shouldReloadForChunkError(null, now)).toBe(true);
  });

  it('does not reload again within a minute', () => {
    expect(shouldReloadForChunkError(String(now - 5_000), now)).toBe(false);
    expect(shouldReloadForChunkError(String(now - 59_999), now)).toBe(false);
  });

  it('reloads once a minute has passed', () => {
    expect(shouldReloadForChunkError(String(now - 60_000), now)).toBe(true);
  });

  it('reloads when the saved value is unreadable or in the future', () => {
    expect(shouldReloadForChunkError('not a time', now)).toBe(true);
    expect(shouldReloadForChunkError(String(now + 3_600_000), now)).toBe(true);
  });
});
