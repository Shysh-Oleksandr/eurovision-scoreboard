import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import BoardRow from './BoardRow';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { resolveStageOrder } from '@/components/setup/utils/readyStage';
import { useEntrySongs } from '@/hooks/useEntrySongs';
import type { Country, EventStage } from '@/models';
import { getRealStage } from '@/realSetup/current';

/**
 * The first show's entries as the theme's board rows, in the real running
 * order (A–Z where it isn't known): as many as the screen has room for,
 * fading out at the end.
 */
const StartRunningOrder: React.FC<{
  stage: EventStage | undefined;
  /**
   * Before the allocation draw no show has its entries yet: everyone taking
   * part, under the contest's name.
   */
  undrawn?: { contest: string; countries: Country[] };
}> = ({ stage: firstStage, undrawn }) => {
  const stage = useMemo(
    () =>
      undrawn
        ? { id: '', name: undrawn.contest, countries: undrawn.countries }
        : firstStage,
    [firstStage, undrawn],
  );
  const t = useTranslations('firstVisit');
  const look = useBoardRowLook();
  const songOf = useEntrySongs();
  const rows = useMemo(() => {
    if (!stage) return [];

    const byCode = new Map(stage.countries.map((c) => [c.code, c]));

    return resolveStageOrder(
      stage,
      undrawn ? undefined : firstStage?.runningOrder,
    ).flatMap((code) => byCode.get(code) ?? []);
  }, [stage, undrawn, firstStage]);

  if (!stage) return <div className="dp-start-rows" />;

  const hasOrder = !!getRealStage(stage.id)?.runningOrder;

  return (
    <div className="dp-start-rows">
      <h3 className="mb-2 truncate text-[13px] font-bold text-white/80">
        {t(hasOrder ? 'runningOrder' : 'inTheShow', { stage: stage.name })}
      </h3>
      <ol className="dp-start-list">
        {rows.map((country, i) => (
          <BoardRow
            key={country.code}
            country={country}
            look={look}
            place={hasOrder ? i + 1 : undefined}
            song={songOf(country.code)}
          />
        ))}
      </ol>
    </div>
  );
};

export default StartRunningOrder;
