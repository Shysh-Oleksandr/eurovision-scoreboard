// Relative: `yarn import:older-editions` runs the vote engine in Node.
import {
  EventStage,
  StageVotingMode,
  VoterChannelMode,
  VoterChannels,
  VotingCountry,
} from '../../models';
import { isJurorCode } from '../jurors';

/** A concrete vote channel a stage phase reads ballots from. */
export type VoteChannel = 'jury' | 'televote' | 'combined';

/** Country code of the "Rest of the World" voter. */
export const ROTW_CODE = 'WW';

/**
 * Rest of the World is a televote-only voter unless the user says otherwise;
 * a juror always votes with the jury (docs/jurors.md).
 */
export const getDefaultVoterChannelMode = (code: string): VoterChannelMode => {
  if (code === ROTW_CODE) return 'televote';

  return isJurorCode(code) ? 'jury' : 'both';
};

/** Whether the voter's channel can be changed (a juror's can't). */
export const hasFixedVoterChannel = (code: string): boolean =>
  isJurorCode(code);

export const getVoterChannelMode = (
  code: string,
  voterChannels?: VoterChannels,
): VoterChannelMode =>
  hasFixedVoterChannel(code)
    ? getDefaultVoterChannelMode(code)
    : voterChannels?.[code] ?? getDefaultVoterChannelMode(code);

/**
 * Whether a voter casts a ballot in `channel`. On a combined stage every
 * voter gives one ballot, made from the halves it votes with (a Jury voter's
 * is all jury, a Televote voter's all televote: docs/combined-voting.md).
 */
export const isVoterInChannel = (
  code: string,
  channel: VoteChannel,
  voterChannels?: VoterChannels,
): boolean => {
  if (channel === 'combined') return true;

  const mode = getVoterChannelMode(code, voterChannels);

  return channel === 'televote' ? mode !== 'jury' : mode !== 'televote';
};

export const filterVotersByChannel = <T extends { code: string }>(
  voters: T[],
  channel: VoteChannel | 'all',
  voterChannels?: VoterChannels,
): T[] =>
  channel === 'all'
    ? voters
    : voters.filter((voter) =>
        isVoterInChannel(voter.code, channel, voterChannels),
      );

/** The modes whose voters can vote with the jury, the televote or both. */
export const modeUsesVoterChannels = (votingMode: StageVotingMode): boolean =>
  votingMode === StageVotingMode.JURY_AND_TELEVOTE ||
  votingMode === StageVotingMode.COMBINED;

/**
 * Per-voter overrides apply in the modes with two channels: Jury and
 * televote, and Combined (each voter's halves). In the others they are kept
 * but paused, so only the defaults (Rest of the World = televote) remain in
 * effect.
 */
export const getEffectiveVoterChannels = (
  stage: Pick<EventStage, 'votingMode' | 'voterChannels'>,
): VoterChannels | undefined =>
  modeUsesVoterChannels(stage.votingMode) ? stage.voterChannels : undefined;

/** The channel the stage is currently voting in. */
export const getStagePhaseChannel = (
  stage: Pick<EventStage, 'votingMode' | 'isJuryVoting'>,
): VoteChannel => {
  switch (stage.votingMode) {
    case StageVotingMode.JURY_ONLY:
      return 'jury';
    case StageVotingMode.TELEVOTE_ONLY:
      return 'televote';
    case StageVotingMode.COMBINED:
      return 'combined';
    default:
      return stage.isJuryVoting ? 'jury' : 'televote';
  }
};

/** Does the mode have a phase reading the given channel? */
export const stageUsesChannel = (
  votingMode: StageVotingMode,
  channel: 'jury' | 'televote',
): boolean => {
  if (votingMode === StageVotingMode.JURY_AND_TELEVOTE) return true;
  // Its phase reads the combined ballots: any voter will do.
  if (votingMode === StageVotingMode.COMBINED) return false;

  return channel === 'jury'
    ? votingMode === StageVotingMode.JURY_ONLY
    : votingMode === StageVotingMode.TELEVOTE_ONLY;
};

/**
 * Prune overrides for voters no longer in the list and drop entries equal to
 * the default. Returns `undefined` when nothing non-default remains.
 */
export const normalizeVoterChannels = (
  voters: VotingCountry[],
  voterChannels?: VoterChannels,
): VoterChannels | undefined => {
  if (!voterChannels) return undefined;

  const codes = new Set(voters.map((voter) => voter.code));
  const normalized: VoterChannels = {};

  Object.entries(voterChannels).forEach(([code, mode]) => {
    if (
      codes.has(code) &&
      !hasFixedVoterChannel(code) &&
      mode !== getDefaultVoterChannelMode(code)
    ) {
      normalized[code] = mode;
    }
  });

  return Object.keys(normalized).length > 0 ? normalized : undefined;
};

export const countVotersByChannel = (
  voters: VotingCountry[],
  voterChannels?: VoterChannels,
): { jury: number; televote: number } => ({
  jury: filterVotersByChannel(voters, 'jury', voterChannels).length,
  televote: filterVotersByChannel(voters, 'televote', voterChannels).length,
});
