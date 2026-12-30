'use client';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useState } from 'react';

import BoardRow from './BoardRow';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import type { EventStage } from '@/models';

const CalmStage: React.FC<{
  stage: EventStage;
  index: number;
  qualifiers: number;
}> = ({ stage, index, qualifiers }) => {
  const t = useTranslations('firstVisit');
  const look = useBoardRowLook();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const count = stage.countries.length;

  return (
    <section className="dp-stage overflow-hidden rounded-[14px]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-[11px] px-3.5 py-[13px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <ChevronDown
          aria-hidden="true"
          className={`size-[19px] flex-none text-white/70 transition-transform duration-200 ${
            open ? '' : '-rotate-90'
          }`}
        />
        <span
          aria-hidden="true"
          className={`dp-scoreboard-font grid size-7 flex-none place-items-center bg-countryItem-juryPlaceContainerBg text-[12.5px] font-bold tabular-nums text-countryItem-juryPlaceText ${
            look.rounded ? 'rounded-full' : 'rounded-sm'
          }`}
          style={look.placeStyle}
        >
          {String(index).padStart(2, '0')}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17.5px] font-extrabold leading-tight tracking-[-.024em] text-white 2cols:text-xl">
            {stage.name}
          </span>
          <span className="block text-[13.5px] font-bold leading-[1.3] text-white/80">
            {qualifiers > 0
              ? t('finalFacts', { count, qualifiers })
              : t('countries', { count })}
          </span>
        </span>
      </button>
      {open && (
        <ul
          id={listId}
          className="grid grid-cols-2 gap-[7px] px-3.5 pb-3.5 md:grid-cols-4"
        >
          {stage.countries.map((country) => (
            <BoardRow key={country.code} country={country} look={look} />
          ))}
        </ul>
      )}
    </section>
  );
};

/** The calmer setup's lineup: a line of facts per stage, to unfold and look at. */
const CalmLineup: React.FC<{ stages: EventStage[] }> = ({ stages }) => (
  <>
    {stages.map((stage, i) => (
      <CalmStage
        key={stage.id}
        stage={stage}
        index={i + 1}
        qualifiers={stages
          .flatMap((s) => s.qualifiesTo ?? [])
          .filter((target) => target.targetStageId === stage.id)
          .reduce((sum, target) => sum + target.amount, 0)}
      />
    ))}
  </>
);

export default CalmLineup;
