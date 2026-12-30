/** The points in a show where a theme can play a sound, in the show's order. */
export const THEME_SOUND_EVENTS = [
  'simulationBackground',
  'stageStart',
  'flagParade',
  'voteIntro',
  'pointsAwarded',
  'douzePoints',
  'newLeader',
  'juryVoteOver',
  'televotePointsReveal',
  'qualifierReveal',
  'qualifierPicked',
  'stageComplete',
  'finalReveal',
  'winner',
] as const;

export type ThemeSoundEventId = (typeof THEME_SOUND_EVENTS)[number];
