'use client';
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  Eye,
  Layers,
  RotateCcw,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import AppPromoReminder from '../appPromo/AppPromoReminder';
import Button from '../common/Button';
import EntrySongText from '../common/EntrySongText';

import { useEventLabel } from './hooks/useEventLabel';
import { WINNER_LANDS_MS } from './winner/choreography';
import WinnerPopup, { WINNER_CLOSE_MS } from './winner/WinnerPopup';

import { useMakeItASeason } from '@/components/seasons/useMakeItASeason';
import { useNationalFinalEnd } from '@/components/seasons/useNationalFinalEnd';
import { getFlagPath } from '@/helpers/getFlagPath';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useEntrySong } from '@/hooks/useEntrySongs';
import { playHaptic } from '@/native/haptics';
import { askForReviewSoon } from '@/native/review';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { openNextYear } from '@/state/nextYearStore';
import {
  useCanWatchQuickResult,
  watchQuickResult,
} from '@/state/quickResultStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { getTelevoteAnimationLeftMs } from '@/televoteAnimation/store';
import { useCoversBackgroundVideo } from '@/theme/backgroundVideo/covers';

const OPEN_DELAY_MS = 3000;
/** The ta-da's second tap comes this long after its first (cues.ts). */
const HAPTIC_SECOND_TAP_MS = 150;
/**
 * A half-width label longer than this takes three lines on a phone unless
 * the icons step out ("Ξεκινήστε από την αρχή", "Back to Eurovision 2027").
 */
const LONG_LABEL = 16;

/** A popup button: an icon and a label that may take two lines. */
const Action = ({
  icon,
  children,
  onClick,
  className = '',
  variant = 'surface',
}: {
  icon?: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
  className?: string;
  variant?: 'surface' | 'cta';
}) => (
  <Button
    variant={variant}
    size="lg"
    className={`w-full min-w-0 justify-center ${className}`}
    Icon={icon}
    onClick={onClick}
  >
    <span className="min-w-0 leading-[1.15]">{children}</span>
  </Button>
);

/**
 * The winner popup, 3 s after the show ends (docs/winner-popup.md): who won
 * what with how many points, the song, and what to do next.
 */
const WinnerModal = () => {
  const t = useTranslations('simulation.winnerModal');
  const tView = useTranslations('simulation.view');
  const tNextYear = useTranslations('nextYear');
  const tQuick = useTranslations('quickResult');
  const tSeason = useTranslations('seasons.end');
  const tSeasonMake = useTranslations('seasons.make');
  const canWatchQuickResult = useCanWatchQuickResult();
  // A season's national final: whose entry it is now, and what's next.
  const finalEnd = useNationalFinalEnd();
  const winnerCountry = useScoreboardStore((state) => state.winnerCountry);
  const winnerSong = useEntrySong(winnerCountry?.code);
  const { event, whatIf } = useEventLabel();
  const popupStyle = useGeneralStore(
    (state) => state.settings.winnerPopupStyle,
  );
  const isWinnerAnimationAlreadyDisplayed = useScoreboardStore(
    (state) => state.isWinnerAnimationAlreadyDisplayed,
  );
  const setEventSetupModalOpen = useCountriesStore(
    (state) => state.setEventSetupModalOpen,
  );
  const [showModal, setShowModal] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const isOpen = showModal && !!winnerCountry;

  // The winner screen covers the board: the background video waits.
  useCoversBackgroundVideo(isOpen);

  useEffect(() => {
    if (winnerCountry && !isWinnerAnimationAlreadyDisplayed) {
      // The flag is there by the time the popup opens.
      new Image().src = getFlagPath(winnerCountry, 'big-rectangle');

      const timer = setTimeout(
        () => setShowModal(true),
        // The last country's televote points are still playing.
        Math.max(OPEN_DELAY_MS, getTelevoteAnimationLeftMs()),
      );

      return () => clearTimeout(timer);
    }
  }, [winnerCountry, isWinnerAnimationAlreadyDisplayed]);

  // Ta-da: the second tap as the flag stands up, or the row lands.
  useEffect(() => {
    if (isOpen)
      playHaptic(
        { id: 'winnerReveal' },
        { delayMs: WINNER_LANDS_MS - HAPTIC_SECOND_TAP_MS },
      );
  }, [isOpen]);

  // Clean up the close timer if the component unmounts mid-animation.
  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const startClose = useCallback((afterClose?: () => void) => {
    // Already on its way: a second tap mustn't run another action.
    if (closeTimerRef.current !== null) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setShowModal(false);
      setIsClosing(false);
      afterClose?.();
      // The show is over: the apps may ask for a store rating now.
      askForReviewSoon('winner-closed');
    }, WINNER_CLOSE_MS);
  }, []);

  // The coming Eurovision's winner: its national finals can come first
  // (seasonHints.ts). The hub opens on the new season's row.
  const season = useMakeItASeason();
  const offerSeason =
    !finalEnd &&
    season.canMake &&
    !season.needsConnection &&
    season.isComingEurovision;

  if (!isOpen || !winnerCountry) return null;

  const startOver = () => startClose(() => setEventSetupModalOpen(true));
  // Next year placement 1 of 4 (docs/event-setup-hub-and-design-tokens.md §8).
  const nextYear = () => startClose(() => openNextYear('winner'));
  const makeSeason = () =>
    startClose(() => {
      void season.make().then((made) => {
        if (made) setEventSetupModalOpen(true);
      });
    });

  const points = toFixedIfDecimalFloat(winnerCountry.points);
  const secondLabel = finalEnd
    ? tSeason('backTo', { contest: finalEnd.mainTitle })
    : tNextYear('button');
  const hasLongLabel = [t('startOver'), secondLabel].some(
    (label) => label.length > LONG_LABEL,
  );
  const startOverButton = (
    <Action icon={<RotateCcw className="size-[18px]" />} onClick={startOver}>
      {t('startOver')}
    </Action>
  );

  return (
    <WinnerPopup
      country={winnerCountry}
      popupStyle={popupStyle}
      isClosing={isClosing}
      onClose={() => startClose()}
      actions={
        <>
          <div
            className="dp-winner-actions"
            data-long-labels={hasLongLabel || undefined}
          >
            {/* After a Quick result: the same votes, given one by one. */}
            {canWatchQuickResult && (
              <Action
                className="col-span-2"
                icon={<Eye className="size-[18px]" />}
                onClick={() => startClose(watchQuickResult)}
              >
                {tQuick('watchItAnyway')}
              </Action>
            )}
            {startOverButton}
            {finalEnd ? (
              <>
                {/* With no final left, Back is the filled one. */}
                <Action
                  variant={finalEnd.nextTitle ? 'surface' : 'cta'}
                  icon={<ArrowLeft className="size-[18px]" />}
                  onClick={() => startClose(finalEnd.goBack)}
                >
                  {secondLabel}
                </Action>
                {finalEnd.nextTitle && (
                  <Action
                    variant="cta"
                    className="col-span-2"
                    onClick={() => startClose(finalEnd.goNext)}
                  >
                    <span className="flex min-w-0 items-center justify-center gap-2">
                      {tSeason('next', { final: finalEnd.nextTitle })}
                      <ArrowRight className="size-[18px] flex-none" />
                    </span>
                  </Action>
                )}
              </>
            ) : (
              <Action
                icon={<CalendarPlus className="size-[18px]" />}
                onClick={nextYear}
              >
                {secondLabel}
              </Action>
            )}
            {offerSeason && (
              <Action
                className="col-span-2"
                icon={<Layers className="size-[18px]" />}
                onClick={makeSeason}
              >
                {tSeasonMake('menuItem')}
              </Action>
            )}
          </div>
          {/* Phones on the website, now and then: the app, for the next show */}
          <AppPromoReminder />
        </>
      }
    >
      <p className="dp-winner-line">
        {/* The row has the points in its own box. */}
        {popupStyle === 'row'
          ? tView('winsEvent', { event })
          : t.rich('winsWith', {
              event,
              points: String(points),
              count: points,
              b: (chunks) => <b>{chunks}</b>,
            })}
        {whatIf && `, ${whatIf}`}
      </p>
      {/* The winning entry, as the broadcast names it */}
      {winnerSong && (
        <p className="dp-winner-line">
          <EntrySongText
            entry={winnerSong}
            songClassName="font-extrabold text-white"
          />
        </p>
      )}
      {/* A national final: whose entry it is now */}
      {finalEnd && (
        <p className="dp-winner-line !font-extrabold !text-white">
          {tSeason('goesTo', {
            contest: finalEnd.mainTitle,
            country: finalEnd.countryName,
          })}
        </p>
      )}
    </WinnerPopup>
  );
};

export default WinnerModal;
