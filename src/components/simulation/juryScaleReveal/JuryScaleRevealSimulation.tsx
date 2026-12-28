'use client';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type JSX } from 'react';

import dynamic from 'next/dynamic';

import RevealColumn from './RevealColumn';
import RevealControls from './RevealControls';
import { useRevealColumns } from './useRevealColumns';

import type { Country } from '@/models';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useQualifiedCountriesPanelGlowStyle } from '@/theme/useQualifiedCountriesPanelGlowStyle';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

const PresentationPanel = dynamic(
  () => import('../../presentationPanel/PresentationPanel'),
  { ssr: false },
);

/*
 * The JESC 2024 "scale countdown" jury board: a fixed-order row of vertical
 * bars, no sorting and no re-ordering, which is why none of the board's
 * FLIP/GSAP machinery is involved here.
 */
const JuryScaleRevealSimulation = (): JSX.Element => {
  const {
    columns,
    isScalePhase,
    isAwaitingFinish,
    nextStepPoints,
    giver,
    isByHand,
    focusCountryCode,
  } = useRevealColumns();
  const t = useTranslations('simulation');

  const presentationModeEnabled = useGeneralStore(
    (state) => state.settings.presentationModeEnabled,
  );
  const isPresenting = useGeneralStore(
    (state) => state.presentationSettings.isPresenting,
  );
  const hideVotingHints = useGeneralStore(
    (state) => state.settings.hideVotingHints,
  );
  const givePoints = useScoreboardStore(
    (state) => state.giveJuryScaleRevealPoints,
  );
  const getCurrentStage = useScoreboardStore((state) => state.getCurrentStage);
  const startCounter = useScoreboardStore((state) => state.startCounter);
  const { roundedCountryContainer } = useThemeSpecifics();
  const roundedPanelGlowStyle = useQualifiedCountriesPanelGlowStyle(
    roundedCountryContainer,
  );

  const isOver = !!getCurrentStage()?.isOver;

  const scrollerRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Why the last tap gave nothing, until the next jury's turn.
  const [refusal, setRefusal] = useState<{
    text: string;
    turn: string;
  } | null>(null);
  const turn = giver ? `${giver.voter.code} ${giver.points}` : '';

  const pick = (country: Country) => {
    if (!giver) return;

    const isItself = giver.voter.code === country.code;

    if (isItself || giver.alreadyGivenCodes.has(country.code)) {
      const names = { voter: giver.voter.name, country: country.name };

      setRefusal({
        text: t(
          isItself
            ? 'juryScaleReveal.cantVoteForItself'
            : 'juryScaleReveal.alreadyGave',
          names,
        ),
        turn,
      });

      return;
    }

    setRefusal(null);
    givePoints(country.code);
  };

  const refusalText = refusal?.turn === turn ? refusal.text : null;
  const hint =
    giver && !isPresenting && !hideVotingHints
      ? t('chooseCountryToGivePoints', { count: giver.points })
      : null;

  // With ~26 participants most columns sit off-screen on a phone, so the board
  // follows the reveal instead of leaving the user to find it.
  useEffect(() => {
    if (!focusCountryCode) return;

    const scroller = scrollerRef.current;
    const column = columnRefs.current[focusCountryCode];

    if (!scroller || !column) return;
    if (scroller.scrollWidth <= scroller.clientWidth) return;

    column.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [focusCountryCode]);

  return (
    <div className="flex flex-col md:gap-4 gap-3 pt-2" key={startCounter}>
      {giver && (hint || refusalText) && (
        <h3
          aria-live="polite"
          className="lg:text-2xl xs:text-xl text-lg text-white [text-shadow:0_0_10px_rgba(0,0,0,0.2)]"
        >
          {refusalText ?? hint}
        </h3>
      )}
      <div
        className={`relative bg-gradient-to-tr from-[30%] from-primary-950 to-primary-900 ${
          roundedCountryContainer
            ? 'qualified-countries-panel--rounded'
            : 'rounded-[10px]'
        } lg:p-4 p-3`}
        style={roundedPanelGlowStyle}
      >
        <div
          ref={scrollerRef}
          className="flex items-end gap-1 xs:gap-1.5 overflow-x-auto overflow-y-hidden pb-1 [--reveal-col-min:2.125rem] [--reveal-col-max:4.5rem] xs:[--reveal-col-min:2.5rem]"
        >
          {columns.map((column) => {
            const { code } = column.country;
            const isBlocked =
              !!giver &&
              (giver.voter.code === code || giver.alreadyGivenCodes.has(code));

            return (
              <RevealColumn
                key={code}
                column={column}
                onPick={giver ? pick : undefined}
                isBlocked={isBlocked}
                isFaded={isBlocked && isByHand}
                columnRef={(element) => {
                  columnRefs.current[code] = element;
                }}
              />
            );
          })}
        </div>
      </div>

      {!isOver && (
        <div className="flex md:flex-row flex-col md:items-stretch gap-2 md:gap-3">
          <RevealControls
            isScalePhase={isScalePhase}
            isAwaitingFinish={isAwaitingFinish}
            nextStepPoints={nextStepPoints}
            giver={isPresenting ? null : giver}
          />
          {presentationModeEnabled && (
            <div className="md:w-[280px] lg:w-[320px] w-full">
              <PresentationPanel />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default JuryScaleRevealSimulation;
