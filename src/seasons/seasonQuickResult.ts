import { saveOpenSeasonContest, switchToSeasonContest } from './seasonActions';
import { useSeasonStore } from './seasonStore';

import { startEventFromSetup } from '@/components/setup/utils/startEventFromSetup';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * Quick result for a season's contests that aren't open (the countries
 * board, the ask-once dialog): each is opened, started if it hasn't been
 * (stages without voters get their stage setup's defaults), run to its
 * winner by the vote engine (`runQuickResult`, docs/quick-result.md) and
 * saved; its winner becomes the country's entry. Then the contest the fan
 * was on opens again.
 */

const finishOpenContest = async () => {
  const board = useScoreboardStore.getState();

  if (!board.currentStageId)
    await startEventFromSetup({ withDefaultVoters: true });
  if (useScoreboardStore.getState().winnerCountry) return;
  const { runQuickResult } = await import(
    '@/components/simulation/quickResult/runQuickResult'
  );

  await runQuickResult('contest');
  await saveOpenSeasonContest({ winnerDecided: true });
};

/** Runs each contest to its winner; resolves to how many got one. */
export const quickResultForSeasonContests = async (
  contestIds: string[],
  { returnTo }: { returnTo?: string | null } = {},
): Promise<number> => {
  const back = returnTo ?? useSeasonStore.getState().openContestId;
  let finished = 0;

  try {
    for (const id of contestIds) {
      await switchToSeasonContest(id);
      if (useSeasonStore.getState().openContestId !== id) continue;
      await finishOpenContest();
      if (useScoreboardStore.getState().winnerCountry) finished += 1;
    }
  } finally {
    if (back && useSeasonStore.getState().openContestId !== back) {
      await switchToSeasonContest(back);
    }
  }

  return finished;
};
