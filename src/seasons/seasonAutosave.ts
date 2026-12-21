import { computeCurrentSetupFingerprint } from '@/helpers/contestFingerprint';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * When a season's open contest saves on its own (spec §3): when a stage
 * ends, when a winner is decided, and a few seconds after a setup edit.
 * Never on a vote: around Eurovision week that would be a request per tap.
 * (Switching contests saves too, in `switchToSeasonContest`.)
 */

export type AutosaveReason = 'stage-end' | 'winner' | 'setup';

export function createSeasonAutosave({
  save,
  isPaused,
  setupDelayMs = 5000,
}: {
  save: (reason: AutosaveReason) => void;
  /** True while a load puts a contest on the board. */
  isPaused: () => boolean;
  setupDelayMs?: number;
}) {
  const start = () => {
    let setupTimer: ReturnType<typeof setTimeout> | null = null;
    let lastFingerprint = computeCurrentSetupFingerprint();

    const offBoard = useScoreboardStore.subscribe((state, previous) => {
      if (isPaused()) return;
      if (state.winnerCountry && !previous.winnerCountry) {
        save('winner');

        return;
      }
      const ended = state.eventStages.some(
        (stage) =>
          stage.isOver &&
          previous.eventStages.some((p) => p.id === stage.id && !p.isOver),
      );

      if (ended) save('stage-end');
    });

    const onSetupChange = () => {
      if (setupTimer) clearTimeout(setupTimer);
      setupTimer = setTimeout(() => {
        setupTimer = null;
        if (isPaused()) return;
        const fingerprint = computeCurrentSetupFingerprint();
        // A save of any kind marks the setup clean (`markContestSetupClean`).
        const saved =
          useGeneralStore.getState().loadedContestFingerprint ??
          lastFingerprint;

        if (fingerprint === saved) return;
        lastFingerprint = fingerprint;
        save('setup');
      }, setupDelayMs);
    };
    const offCountries = useCountriesStore.subscribe(onSetupChange);
    const offGeneral = useGeneralStore.subscribe(onSetupChange);

    return () => {
      offBoard();
      offCountries();
      offGeneral();
      if (setupTimer) clearTimeout(setupTimer);
    };
  };

  return { start };
}
