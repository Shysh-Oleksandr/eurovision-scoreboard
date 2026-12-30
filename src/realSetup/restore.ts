import { editionAssignments, editionStages, givesPoints } from './compare';

import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import type { EventStage } from '@/models';
import { useAllocationDrawStore } from '@/state/allocationDrawStore';
import { useCountriesStore } from '@/state/countriesStore';

/** The stage gives 12, 10, 8 … 1 whatever Settings say. */
const withStandardPoints = (stage: EventStage): EventStage => {
  const { default: points } = PREDEFINED_SYSTEMS_MAP;

  return {
    ...stage,
    overrides: {
      ...stage.overrides,
      pointsSystem: {
        pointsSystem: points,
        televotePointsSystem: points,
        splitPointsSystem: false,
        allowMultiplePointsToSameEntry: false,
      },
    },
  };
};

/**
 * Back to the real setup: the edition's countries, stages, voters, running
 * order, voting system and points. The theme, odds, songs, names, flags and
 * Settings stay. The setup only: a running show goes on as it is. Returns
 * its undo; null when there's no real setup to go back to.
 */
export const restoreRealSetup = (): (() => void) | null => {
  const {
    configuredEventStages,
    eventAssignments,
    jurors,
    lineupReal,
    usesRealSetup,
  } = useCountriesStore.getState();

  if (!lineupReal.setup) return null;

  const draw = useAllocationDrawStore.getState();
  const stages = editionStages(lineupReal.setup).map((stage) => {
    // The stage's own points go; its odds and the rest stay.
    const kept = {
      ...configuredEventStages.find((s) => s.id === stage.id)?.overrides,
    };

    delete kept.pointsSystem;

    const overrides = { ...kept, ...stage.overrides };
    const restored = {
      ...stage,
      ...(Object.keys(overrides).length > 0 ? { overrides } : {}),
    };

    return givesPoints(restored, stage)
      ? restored
      : withStandardPoints(restored);
  });

  const missing = (lineupReal.setup.jurors ?? []).filter(
    (real) => !jurors.some((juror) => juror.code === real.code),
  );

  useAllocationDrawStore.getState().reset();
  useCountriesStore.setState({
    jurors: [...missing, ...jurors],
    configuredEventStages: stages,
    eventAssignments: editionAssignments(stages),
    usesRealSetup: true,
  });

  return () => {
    useAllocationDrawStore.setState(draw);
    useCountriesStore.setState({
      configuredEventStages,
      eventAssignments,
      jurors,
      usesRealSetup,
    });
  };
};
