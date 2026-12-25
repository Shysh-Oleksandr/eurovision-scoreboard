import { describe, expect, it } from 'vitest';

import {
  isJuryTogether,
  isJuryTogetherPhase,
  resolveJuryAnnouncement,
} from './juryAnnouncement';
import { isJuryScaleRevealActive } from './juryScaleReveal';

import { EventStage, StageVotingMode } from '@/models';

/* How a stage's jury announces (docs/jurors.md): juror by juror, or all at once. */

const stage = (
  votingMode: StageVotingMode,
  juryAnnouncement?: 'each' | 'together',
  extra: Partial<EventStage> = {},
): EventStage => ({
  id: 'F',
  name: 'Final',
  order: 0,
  votingMode,
  countries: [],
  isOver: false,
  isJuryVoting: votingMode !== StageVotingMode.TELEVOTE_ONLY,
  ...(juryAnnouncement ? { overrides: { juryAnnouncement } } : {}),
  ...extra,
});

describe('resolveJuryAnnouncement', () => {
  it('is juror by juror unless the stage says all at once', () => {
    expect(
      resolveJuryAnnouncement(stage(StageVotingMode.JURY_AND_TELEVOTE)),
    ).toBe('each');
    expect(resolveJuryAnnouncement(undefined)).toBe('each');
    for (const mode of [
      StageVotingMode.JURY_AND_TELEVOTE,
      StageVotingMode.JURY_ONLY,
      StageVotingMode.COMBINED,
    ]) {
      expect(isJuryTogether(stage(mode, 'together'))).toBe(true);
    }
  });

  it('has nothing to announce on a Televote only stage', () => {
    expect(
      isJuryTogether(stage(StageVotingMode.TELEVOTE_ONLY, 'together')),
    ).toBe(false);
  });

  it('is the running phase only while the jury votes', () => {
    const final = stage(StageVotingMode.JURY_AND_TELEVOTE, 'together');

    expect(isJuryTogetherPhase(final)).toBe(true);
    expect(isJuryTogetherPhase({ ...final, isJuryVoting: false })).toBe(false);
    expect(isJuryTogetherPhase({ ...final, isOver: true })).toBe(false);
  });

  it('turns the scale countdown off on its stage', () => {
    const params = {
      enableJuryScaleReveal: true,
      isPickQualifiersMode: false,
      juryScaleReveal: null,
      votingCountryIndex: 0,
      votingPointsIndex: 0,
      viewedStageId: null,
      showAllParticipants: false,
    };

    expect(
      isJuryScaleRevealActive({
        ...params,
        stage: stage(StageVotingMode.JURY_AND_TELEVOTE, 'together'),
      }),
    ).toBe(false);
  });
});
