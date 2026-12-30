import type { ThemeSoundEventId } from '@/theme/themeSoundEvents';

/** The moments as the show runs, in the four groups the lists show them in. */
export const SOUND_MOMENT_GROUPS = [
  {
    id: 'opening',
    moments: ['simulationBackground', 'stageStart', 'flagParade', 'voteIntro'],
  },
  {
    id: 'voting',
    moments: [
      'pointsAwarded',
      'douzePoints',
      'newLeader',
      'juryVoteOver',
      'televotePointsReveal',
    ],
  },
  {
    id: 'qualifiers',
    moments: ['qualifierReveal', 'qualifierPicked', 'stageComplete'],
  },
  { id: 'result', moments: ['finalReveal', 'winner'] },
] as const satisfies readonly {
  id: string;
  moments: readonly ThemeSoundEventId[];
}[];
