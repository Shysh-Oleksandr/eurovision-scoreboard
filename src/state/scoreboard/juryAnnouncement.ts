import { EventStage, JuryAnnouncement, StageVotingMode } from '@/models';

/*
 * How a stage's jury announces (docs/jurors.md): juror by juror, as at
 * Eurovision (`each`, the default), or every jury ballot at once and then
 * the televote, as at Vidbir (`together`). A stage setting only
 * (`overrides.juryAnnouncement`), set by an official lineup's seed or the
 * stage setup's General tab.
 */

/** The stage's style; a stage without a jury has nothing to announce. */
export const resolveJuryAnnouncement = (
  stage: Pick<EventStage, 'votingMode' | 'overrides'> | undefined | null,
): JuryAnnouncement =>
  stage &&
  stage.votingMode !== StageVotingMode.TELEVOTE_ONLY &&
  stage.overrides?.juryAnnouncement === 'together'
    ? 'together'
    : 'each';

/** The stage gives its jury's points all at once. */
export const isJuryTogether = (
  stage: Pick<EventStage, 'votingMode' | 'overrides'> | undefined | null,
): boolean => resolveJuryAnnouncement(stage) === 'together';

/** The jury phase of a stage that announces all at once is running now. */
export const isJuryTogetherPhase = (
  stage:
    | Pick<EventStage, 'votingMode' | 'overrides' | 'isJuryVoting' | 'isOver'>
    | undefined
    | null,
): boolean =>
  !!stage && stage.isJuryVoting && !stage.isOver && isJuryTogether(stage);
