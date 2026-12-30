import type { EditionHistory } from '../data/history/editionHistory';
import { historyRunningOrder } from '../data/history/editionHistory';
import {
  isTelevoteByBallot,
  replayCombineBy,
  replayVoters,
  replayVotingMode,
} from '../data/history/roundRules';
import type { EditionFile } from '../history/editionsData';
import type { CountriesPreset, RealSetup } from '../models';

/*
 * The lineup files' `realSetup` block, from the results files
 * (`yarn import:real-setups`; docs/first-visit.md §1). Relative imports
 * only: it runs in Node too.
 */

/** Eurovision, from `public/data/history/esc-<year>.json`. */
export const realSetupFromHistory = (
  history: EditionHistory,
  { countries, voters = [] }: CountriesPreset,
): RealSetup => ({
  stages: history.rounds.map((round) => {
    const votingMode = replayVotingMode(round);

    return {
      id: round.stage,
      votingMode,
      ...replayCombineBy(history.year, round, votingMode),
      ...(isTelevoteByBallot(round, votingMode)
        ? { televoteByBallot: true as const }
        : {}),
      runningOrder: historyRunningOrder(round),
      voters: replayVoters(round, [...countries, ...voters]),
    };
  }),
});

/**
 * Junior, from `public/data/editions/jesc-<year>.json`: no ballots, so only
 * the running order, and the spokesperson order when the lineup has it.
 */
export const realSetupFromEdition = (
  edition: EditionFile,
  { countries }: CountriesPreset,
): RealSetup => {
  const codeOf = new Map(
    edition.entries.map((entry) => [entry.id, entry.code]),
  );
  const spokespersons = countries.every(
    (c) => c.spokespersonOrder !== undefined,
  )
    ? [...countries]
        .sort((a, b) => a.spokespersonOrder! - b.spokespersonOrder!)
        .map((c) => c.code)
    : null;

  return {
    stages: edition.rounds.map((round) => ({
      id: round.stage,
      runningOrder: [...round.results]
        .sort((a, b) => (a.running ?? 0) - (b.running ?? 0))
        .map((result) => codeOf.get(result.id) ?? ''),
      ...(spokespersons ? { voters: spokespersons } : {}),
    })),
  };
};
