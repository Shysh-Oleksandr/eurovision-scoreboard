/*
 * The intro before each vote (docs/vote-intro.md): when it plays, and in
 * which look. Names only, so the stores can read them; the looks themselves
 * are in `scenes/`.
 */

/** `settings.voteIntro`. `random`: in presentations and with Random too. */
export type VoteIntro = 'off' | 'presentations' | 'random';

/** The setting's options, in the order of its dropdown. */
export const VOTE_INTRO_OPTIONS: VoteIntro[] = [
  'off',
  'presentations',
  'random',
];

export const DEFAULT_VOTE_INTRO: VoteIntro = 'presentations';

/** A value this version doesn't know (a newer one synced it): the default. */
export const resolveVoteIntro = (value: unknown): VoteIntro =>
  VOTE_INTRO_OPTIONS.includes(value as VoteIntro)
    ? (value as VoteIntro)
    : DEFAULT_VOTE_INTRO;

/**
 * The looks, in the order of their dropdowns. `bands`: ESC 2023's rings in
 * the flag's colours round a huge name. `heart`: ESC 2026's flag in a heart.
 * Mirrored by the backend's THEME_VOTE_INTRO_LOOKS. A new one also needs its
 * scene (`scenes/index.ts`), its time (`timings.ts`) and a label.
 */
export const VOTE_INTRO_LOOKS = ['bands', 'heart'] as const;

export type VoteIntroLook = (typeof VOTE_INTRO_LOOKS)[number];

export const isVoteIntroLook = (value: unknown): value is VoteIntroLook =>
  VOTE_INTRO_LOOKS.includes(value as VoteIntroLook);

/** `settings.voteIntroLook`: the theme's own look, or one for every theme. */
export type VoteIntroLookSetting = 'theme' | VoteIntroLook;

export const VOTE_INTRO_LOOK_OPTIONS: VoteIntroLookSetting[] = [
  'theme',
  ...VOTE_INTRO_LOOKS,
];

export const DEFAULT_VOTE_INTRO_LOOK: VoteIntroLookSetting = 'theme';

export const resolveVoteIntroLookSetting = (
  value: unknown,
): VoteIntroLookSetting =>
  isVoteIntroLook(value) ? value : DEFAULT_VOTE_INTRO_LOOK;

/** The look that plays: the one picked in Settings, else the theme's. */
export const pickVoteIntroLook = (
  setting: unknown,
  themeLook: VoteIntroLook,
): VoteIntroLook => {
  const picked = resolveVoteIntroLookSetting(setting);

  return picked === 'theme' ? themeLook : picked;
};
