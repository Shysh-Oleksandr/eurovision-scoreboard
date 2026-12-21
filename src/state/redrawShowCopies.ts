import { useScoreboardStore } from './scoreboardStore';

import type { Country, EventStage } from '@/models';

/** What a running show holds copies of a country in. */
export type ShowCopies = {
  eventStages?: EventStage[];
  winnerCountry?: Country | null;
};

/**
 * Redraws the running show's copies of some countries (a new name or flag):
 * its stages, the winner and every undo / redo step, so Undo never brings
 * the old ones back. Recording is paused: a redraw isn't a step of its own.
 * `redraw` returns the state itself when nothing in it changes.
 */
export const redrawShowCopies = (
  redraw: <S extends ShowCopies>(state: S) => S,
) => {
  const history = useScoreboardStore.temporal.getState();
  const current = useScoreboardStore.getState();
  const redrawn = redraw(current);

  if (redrawn !== current) {
    const wasTracking = history.isTracking;

    if (wasTracking) history.pause();
    useScoreboardStore.setState({
      eventStages: redrawn.eventStages,
      winnerCountry: redrawn.winnerCountry,
    });
    if (wasTracking) history.resume();
  }

  if (history.pastStates.length > 0 || history.futureStates.length > 0) {
    useScoreboardStore.temporal.setState({
      pastStates: history.pastStates.map(redraw),
      futureStates: history.futureStates.map(redraw),
    });
  }
};
