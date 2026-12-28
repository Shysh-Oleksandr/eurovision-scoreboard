/*
 * "Popups during the vote" (docs/vote-popups.md): what shows in the voter's
 * place. Names only, so the stores can read them.
 */

/** `settings.votePopups`. `leaderAndDouze`: the 12's popup too. */
export type VotePopups = 'off' | 'leader' | 'leaderAndDouze';

/** The setting's options, in the order of its dropdown. */
export const VOTE_POPUPS_OPTIONS: VotePopups[] = [
  'off',
  'leader',
  'leaderAndDouze',
];

export const DEFAULT_VOTE_POPUPS: VotePopups = 'leader';

/** A value this version doesn't know (a newer one synced it): the default. */
export const resolveVotePopups = (value: unknown): VotePopups =>
  VOTE_POPUPS_OPTIONS.includes(value as VotePopups)
    ? (value as VotePopups)
    : DEFAULT_VOTE_POPUPS;
