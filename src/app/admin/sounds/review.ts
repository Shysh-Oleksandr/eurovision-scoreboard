import type {
  CandidatesResponse,
  CandidateState,
} from '@/types/soundLibraryAdmin';

/**
 * The list after a decision, before the server is asked again: the sound
 * leaves it with its similar versions, as they stay listed under it. A
 * similar version keeps its place and only shows what was decided.
 */
export const afterReview = (
  data: CandidatesResponse,
  hash: string,
  state: CandidateState,
  librarySoundId?: string,
): CandidatesResponse => {
  if (data.candidates.some((candidate) => candidate.hash === hash)) {
    return {
      ...data,
      total: Math.max(0, data.total - 1),
      candidates: data.candidates.filter(
        (candidate) => candidate.hash !== hash,
      ),
    };
  }

  const similar = data.similar[hash];

  return similar
    ? {
        ...data,
        similar: {
          ...data.similar,
          [hash]: { ...similar, state, librarySoundId },
        },
      }
    : data;
};
