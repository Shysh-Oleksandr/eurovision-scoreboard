import { describe, expect, it } from 'vitest';

import { afterReview } from './review';

import type {
  CandidatesResponse,
  SoundCandidate,
} from '@/types/soundLibraryAdmin';

const candidate = (hash: string, similar: string[] = []): SoundCandidate => ({
  hash,
  url: `https://cdn.example.com/${hash}.mp3`,
  moments: [{ moment: 'douzePoints', themes: 3 }],
  fans: 3,
  themes: 3,
  contests: 3,
  similar,
  state: 'new',
});

const page: CandidatesResponse = {
  candidates: [candidate('a', ['x', 'y']), candidate('b')],
  similar: { x: candidate('x'), y: candidate('y') },
  total: 2,
  page: 1,
  totalPages: 1,
  years: [],
};

describe('afterReview', () => {
  it('takes the sound off the list, its similar versions with it', () => {
    const next = afterReview(page, 'a', 'added', 's1');

    expect(next.candidates.map((c) => c.hash)).toEqual(['b']);
    expect(next.total).toBe(1);
  });

  it('keeps a similar version in place with what was decided', () => {
    const next = afterReview(page, 'x', 'added', 's1');

    expect(next.candidates).toBe(page.candidates);
    expect(next.total).toBe(2);
    expect(next.similar.x).toMatchObject({
      state: 'added',
      librarySoundId: 's1',
    });
    expect(next.similar.y.state).toBe('new');
  });

  it('leaves a list without the sound alone', () => {
    expect(afterReview(page, 'z', 'skipped')).toBe(page);
  });
});
