import { getRealStage } from './current';
import { isInRealOrder } from './order';
import { allTelevote } from './stages';

import { useCountriesStore } from '@/state/countriesStore';

/**
 * Next year: the contest keeps the edition's format (stages, voting
 * system, points), but not who sang when or who voted. A televote read out
 * country by country stays one for the new countries too.
 */
export const leaveRealSetup = () => {
  const { configuredEventStages, getAllCountries, usesRealSetup } =
    useCountriesStore.getState();

  if (!usesRealSetup) return;

  useCountriesStore.setState({
    configuredEventStages: configuredEventStages.map((stage) => {
      const real = getRealStage(stage.id);
      const followed =
        real?.runningOrder &&
        stage.runningOrder &&
        isInRealOrder(stage.runningOrder, real.runningOrder);

      return {
        ...stage,
        ...(followed ? { runningOrder: undefined } : {}),
        ...(real?.televoteByBallot
          ? { voterChannels: allTelevote(getAllCountries().map((c) => c.code)) }
          : {}),
      };
    }),
    usesRealSetup: false,
  });
};
