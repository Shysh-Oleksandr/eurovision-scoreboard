import { Country, StageVotingMode } from '@/models';
import {
  FinalRevealPlaces,
  getFinalRevealPlaces,
} from '@/state/scoreboard/finalRevealPlaces';
import { buildStageTiebreak } from '@/state/scoreboard/tiebreak';
import { useScoreboardStore } from '@/state/scoreboardStore';

export interface RevealSnapshot {
  places: FinalRevealPlaces;
  leader: Country;
  /** Before its televote. */
  last: Country;
  countries: Country[];
  isTelevoteOnly: boolean;
}

/**
 * The standings as the reveal starts. Everyone but the last country is
 * final, so this never changes while the panel is up. Mounted after the last
 * country's televote already landed (a remount mid-reveal), it counts from
 * before that televote.
 */
export const takeRevealSnapshot = (lastCode: string): RevealSnapshot | null => {
  const state = useScoreboardStore.getState();
  const stage = state.getCurrentStage();
  const lastNow = stage?.countries.find((c) => c.code === lastCode);

  if (!stage || !lastNow) return null;

  const last = lastNow.isVotingFinished
    ? {
        ...lastNow,
        points: lastNow.points - lastNow.televotePoints,
        televotePoints: 0,
      }
    : lastNow;
  const countries = stage.countries.map((c) =>
    c.code === lastCode ? last : c,
  );
  const places = getFinalRevealPlaces(
    countries,
    lastCode,
    stage.runningOrder,
    buildStageTiebreak(stage.votingMode, state.predefinedVotes[stage.id]),
  );
  const leader = countries.find((c) => c.code === places?.leaderCode);

  if (!places || !leader) return null;

  return {
    places,
    leader,
    last,
    countries,
    isTelevoteOnly: stage.votingMode === StageVotingMode.TELEVOTE_ONLY,
  };
};
