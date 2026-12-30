'use client';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarPlus,
  ChartBar,
  ChevronDown,
  Eye,
  EyeOff,
  LayoutList,
  ListChecks,
  Share2,
  Split,
  Layers,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useState } from 'react';

import dynamic from 'next/dynamic';

import { useEventLabel } from '../hooks/useEventLabel';

import { usePhaseResults } from './usePhaseResults';
import { WindowFrame } from './VoterWindow';
import { WINDOW_CLASS } from './VotingColumn';

import { useBoardScreensStore } from '@/boardScreens/store';
import Button from '@/components/common/Button';
import EntrySongText from '@/components/common/EntrySongText';
import {
  useCanStartNextYear,
  useIsShowOver,
} from '@/components/nextYear/useCanStartNextYear';
import { useMakeItASeason } from '@/components/seasons/useMakeItASeason';
import { useNationalFinalEnd } from '@/components/seasons/useNationalFinalEnd';
import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import { openHistory } from '@/history/navigation';
import { historyPath } from '@/history/route';
import { useEntrySong } from '@/hooks/useEntrySongs';
import {
  canShowQualifiers,
  closeQualifiersScreen,
  openQualifiersScreen,
  useQualifiersScreenStore,
} from '@/qualifiersScreen/store';
import { useShortcut } from '@/shortcuts/registry';
import { useCountriesStore } from '@/state/countriesStore';
import { openNextYear } from '@/state/nextYearStore';
import {
  useCanWatchQuickResult,
  watchQuickResult,
} from '@/state/quickResultStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { openWhatIf } from '@/state/whatIfStore';

const FinalStatsModal = dynamic(() => import('../finalStats/FinalStatsModal'), {
  ssr: false,
});

interface ResultsPanelProps {
  variant: 'column' | 'sheet' | 'stripe';
  /**
   * Column on a phone on its side: the sheet's arrangement (winner line,
   * icon buttons) in the column's panel, scrolling when it runs long.
   */
  compact?: boolean;
  onShare: () => void;
  /**
   * After the final reveal (still on screen): back to the board. The main
   * action then, since a final has nothing to continue to.
   */
  onBackToScoreboard?: () => void;
  /** Stripe only: leaves the minimal view. */
  trailing?: React.ReactNode;
}

/** A select drawn as a `surface` button, as tall as its neighbours (`size`). */
const StageSelect = ({
  value,
  stages,
  onChange,
  size,
}: {
  value: string;
  stages: { id: string; name: string }[];
  onChange: (id: string) => void;
  size: 'md' | 'lg';
}) => {
  const t = useTranslations('simulation.phaseActions');
  const id = useId();
  const current = stages.find((stage) => stage.id === value);

  return (
    <div
      className={`dp-act relative flex items-center justify-between gap-2 rounded-xl font-extrabold text-white ${
        size === 'md'
          ? 'h-10 px-3 text-[13px]'
          : 'h-[46px] px-3.5 text-[13.5px]'
      }`}
    >
      <label htmlFor={id} className="sr-only">
        {t('selectEventStage')}
      </label>
      <span className="truncate">{current?.name}</span>
      <ChevronDown className="size-[18px] shrink-0 opacity-75" />
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {stages.map((stage) => (
          <option key={stage.id} value={stage.id}>
            {stage.name}
          </option>
        ))}
      </select>
    </div>
  );
};

/**
 * Once a stage is over: its winner's window ("wins Semi-Final 1", "wins
 * Eurovision 2026"; "… is over" only when nobody got a point), Stats, Share, the stage select and non-qualifiers after the final,
 * and Continue, the only filled button.
 */
const ResultsPanel = ({
  variant,
  compact = false,
  onShare,
  onBackToScoreboard,
  trailing,
}: ResultsPanelProps) => {
  const t = useTranslations('simulation');
  const tNextYear = useTranslations('nextYear');
  const { event, whatIf } = useEventLabel();
  // "wins Eurovision 2023, juries only".
  const eventLabel = [event, whatIf].filter(Boolean).join(', ');
  const results = usePhaseResults();
  const canStartNextYear = useCanStartNextYear();
  const tSeason = useTranslations('seasons.end');
  // A season's national final, once over: whose entry it is now, Back to
  // the main contest and Next: the next unfinished final (mock 02 §5).
  const nationalFinalEnd = useNationalFinalEnd();
  // (Not while the final reveal holds the screen: View scoreboard first.)
  const showOver = useIsShowOver();
  const finalEnd = showOver && !onBackToScoreboard ? nationalFinalEnd : null;
  const isRealShow = useScoreboardStore((state) => state.realShow !== null);
  const tRealShow = useTranslations('realShow');
  const tHistory = useTranslations('history');
  const winnerSong = useEntrySong(results.winner?.code);
  const tQuick = useTranslations('quickResult');
  const tFirst = useTranslations('firstVisit');
  const tCommon = useTranslations('common');
  const canWatchQuickResult = useCanWatchQuickResult();
  const tSeasonMake = useTranslations('seasons.make');
  const season = useMakeItASeason();
  const setEventSetupModalOpen = useCountriesStore(
    (state) => state.setEventSetupModalOpen,
  );
  const [statsOpen, setStatsOpen] = useState(false);
  const [statsLoaded, setStatsLoaded] = useState(false);

  const {
    winner,
    viewedStage,
    eventStages,
    showStageSelect,
    showNonQualifiersToggle,
    showAllParticipants,
    toggleShowAllParticipants,
    selectStage,
    canContinue,
    nextPhase,
    handleContinue,
    openStageSetup,
  } = results;

  // The qualifiers and the board, one button for both ways
  // (docs/qualifiers-screen.md §3).
  const hasBoardScreen = useBoardScreensStore((state) => state.hasScreen);
  const canSeeQualifiers =
    useScoreboardStore(canShowQualifiers) && hasBoardScreen;
  const isQualifiersUp = useQualifiersScreenStore(
    (state) => state.open !== null,
  );

  // While the final reveal is still on screen, picking a stage or the
  // non-qualifiers also leaves it, so the board shows the change.
  const showStage = (stageId: string) => {
    selectStage(stageId);
    onBackToScoreboard?.();
  };
  const toggleNonQualifiers = () => {
    toggleShowAllParticipants();
    onBackToScoreboard?.();
  };

  // Enter runs the filled button: View scoreboard after the final reveal,
  // else Continue.
  const mainAction =
    onBackToScoreboard ?? (canContinue ? handleContinue : undefined);

  useShortcut('continue', () => mainAction?.(), !!mainAction);
  useShortcut('stats', () => setStatsOpen(true));

  const title =
    winner?.name ?? t('view.stageOver', { stage: viewedStage?.name ?? '' });
  const caption = winner
    ? t('view.winsEvent', {
        event:
          viewedStage && !viewedStage.isLastStage
            ? viewedStage.name
            : eventLabel,
      })
    : undefined;
  const songLine = winnerSong && (
    <EntrySongText entry={winnerSong} songClassName="font-bold text-white" />
  );
  const goesToLine =
    finalEnd &&
    tSeason('goesTo', {
      contest: finalEnd.mainTitle,
      country: finalEnd.countryName,
    });

  const statsModal = (statsOpen || statsLoaded) && (
    <FinalStatsModal
      isOpen={statsOpen}
      onClose={() => setStatsOpen(false)}
      onLoaded={() => setStatsLoaded(true)}
    />
  );

  // Continue goes straight to the next stage; this opens its stage setup
  // first (docs/first-visit.md §3). On phones the two share a row, so
  // Continue leaves the stage's name out there.
  const sharesRow = variant === 'sheet' && !!openStageSetup;
  const stageSetupButton = canContinue && openStageSetup && (
    <Button
      variant="surface"
      size={variant === 'stripe' ? 'md' : sharesRow ? 'xl' : 'lg'}
      className={
        sharesRow
          ? 'dp-order-voters'
          : variant === 'stripe'
          ? ''
          : 'w-full justify-center'
      }
      onClick={openStageSetup}
    >
      {tFirst('orderAndVoters')}
    </Button>
  );
  const continueButton = canContinue && (
    <Button
      variant="cta"
      size={variant === 'stripe' ? 'md' : 'xl'}
      snowCap={variant === 'stripe' ? undefined : 'continue'}
      className={`flex items-center justify-center gap-2 ${
        sharesRow ? 'min-w-0 flex-1' : 'w-full'
      }`}
      onClick={handleContinue}
      shortcut={onBackToScoreboard ? undefined : 'continue'}
    >
      <span className="flex items-center gap-2">
        {sharesRow
          ? tCommon('continue')
          : t('phaseActions.continueTo', { nextPhase: nextPhase ?? '' })}
        <ArrowRight className="size-[18px]" />
      </span>
    </Button>
  );

  const viewScoreboardButton = onBackToScoreboard && (
    <Button
      variant="cta"
      size={variant === 'stripe' ? 'md' : 'xl'}
      className="w-full justify-center"
      Icon={<LayoutList className="size-[18px]" />}
      onClick={onBackToScoreboard}
      shortcut="continue"
    >
      {t('backToScoreboard')}
    </Button>
  );

  // A full-width button on phones would make the sheet taller, and the board
  // over it would have to shrink: an icon there, as in the stripe.
  const isQualifiersIcon = variant !== 'column';
  const qualifiersLabel = isQualifiersUp
    ? t('backToScoreboard')
    : t('qualifiersScreen.button');
  const qualifiersButton = canSeeQualifiers && (
    <Button
      variant="surface"
      size={variant === 'stripe' ? 'md' : 'lg'}
      className={isQualifiersIcon ? '' : 'w-full justify-center'}
      title={isQualifiersIcon ? qualifiersLabel : undefined}
      aria-label={isQualifiersIcon ? qualifiersLabel : undefined}
      Icon={
        isQualifiersUp ? (
          <LayoutList className="size-[18px]" />
        ) : (
          <ListChecks className="size-[18px]" />
        )
      }
      onClick={isQualifiersUp ? closeQualifiersScreen : openQualifiersScreen}
      shortcut={isQualifiersUp ? 'random' : undefined}
    >
      {isQualifiersIcon ? undefined : qualifiersLabel}
    </Button>
  );

  const nqToggle = showNonQualifiersToggle && (
    <Button
      variant="surface"
      size={variant === 'stripe' ? 'md' : 'lg'}
      className="justify-start"
      aria-pressed={showAllParticipants}
      Icon={
        showAllParticipants ? (
          <EyeOff className="size-[18px]" />
        ) : (
          <Eye className="size-[18px]" />
        )
      }
      onClick={toggleNonQualifiers}
    >
      {/* May take two lines in a half-width cell; the button keeps its
          height (the stage select's). */}
      <span className="min-w-0 text-left leading-[1.15]">
        {showAllParticipants
          ? t('phaseActions.finalistsOnly')
          : t('view.showNonQualifiers')}
      </span>
    </Button>
  );

  // Next year placement 2 of 4 (docs/event-setup-hub-and-design-tokens.md
  // §8): where Continue sits during the show. The stripe has room for an
  // icon only, like Stats and Share there.
  const nextYearButton =
    canStartNextYear &&
    (variant === 'stripe' ? (
      <Button
        variant="surface"
        size="md"
        title={tNextYear('button')}
        aria-label={tNextYear('button')}
        Icon={<CalendarPlus className="size-[18px]" />}
        onClick={() => openNextYear('results')}
      />
    ) : (
      <Button
        variant="surface"
        size="lg"
        className="w-full justify-center"
        Icon={<CalendarPlus className="size-[18px]" />}
        onClick={() => openNextYear('results')}
      >
        {tNextYear('button')}
      </Button>
    ));

  // A national final's way on: Next (filled) and Back to the main contest;
  // with no final left, Back is the filled one.
  const backButton =
    finalEnd &&
    (variant === 'stripe' && finalEnd.nextTitle ? (
      <Button
        variant="surface"
        size="md"
        title={tSeason('backTo', { contest: finalEnd.mainTitle })}
        aria-label={tSeason('backTo', { contest: finalEnd.mainTitle })}
        Icon={<ArrowLeft className="size-[18px]" />}
        onClick={finalEnd.goBack}
      />
    ) : (
      <Button
        variant={finalEnd.nextTitle ? 'surface' : 'cta'}
        size={variant === 'stripe' ? 'md' : finalEnd.nextTitle ? 'lg' : 'xl'}
        className={variant === 'stripe' ? '' : 'w-full justify-center'}
        Icon={<ArrowLeft className="size-[18px]" />}
        onClick={finalEnd.goBack}
      >
        {tSeason('backTo', { contest: finalEnd.mainTitle })}
      </Button>
    ));
  const nextFinalButton = finalEnd?.nextTitle && (
    <Button
      variant="cta"
      size={variant === 'stripe' ? 'md' : 'xl'}
      className={
        variant === 'stripe' ? '' : 'w-full justify-center gap-2 min-w-0'
      }
      onClick={finalEnd.goNext}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="truncate">
          {tSeason('next', { final: finalEnd.nextTitle })}
        </span>
        <ArrowRight className="size-[18px] flex-none" />
      </span>
    </Button>
  );
  const seasonButtons = finalEnd && (
    <>
      {backButton}
      {nextFinalButton}
    </>
  );

  // The coming Eurovision, finished outside a season: its national finals
  // can come first (seasonHints.ts). Quiet, beside Next year; the hub
  // opens on the new season's row.
  const offerSeason =
    canStartNextYear &&
    !isRealShow &&
    season.canMake &&
    !season.needsConnection &&
    season.isComingEurovision;
  const makeSeason = () =>
    void season.make().then((made) => {
      if (made) setEventSetupModalOpen(true);
    });
  const makeSeasonButton =
    offerSeason &&
    (variant === 'stripe' ? (
      <Button
        variant="surface"
        size="md"
        title={tSeasonMake('menuItem')}
        aria-label={tSeasonMake('menuItem')}
        Icon={<Layers className="size-[18px]" />}
        disabled={season.making}
        onClick={makeSeason}
      />
    ) : (
      <Button
        variant="surface"
        size="lg"
        className="w-full justify-center dp-act--quiet"
        Icon={<Layers className="size-[18px]" />}
        disabled={season.making}
        onClick={makeSeason}
      >
        {tSeasonMake('menuItem')}
      </Button>
    ));

  // After a real final (or a what-if): the same final with some of its
  // votes left out (docs/edition-history.md §7).
  const whatIfButton =
    canStartNextYear &&
    isRealShow &&
    (variant === 'stripe' ? (
      <Button
        variant="surface"
        size="md"
        title={tRealShow('whatIfMenuItem')}
        aria-label={tRealShow('whatIfMenuItem')}
        Icon={<Split className="size-[18px]" />}
        onClick={openWhatIf}
      />
    ) : (
      <Button
        variant="surface"
        size="lg"
        className="w-full justify-center"
        Icon={<Split className="size-[18px]" />}
        onClick={openWhatIf}
      >
        {tRealShow('whatIfMenuItem')}
      </Button>
    ));

  // After a real final: the real results in History (docs/history.md).
  const realShowYear = useScoreboardStore((state) => state.realShow?.year);
  const realResultsButton = canStartNextYear &&
    isRealShow &&
    realShowYear !== undefined &&
    variant !== 'stripe' && (
      <Button
        variant="surface"
        size="lg"
        className="w-full justify-center"
        Icon={<BookOpen className="size-[18px]" />}
        onClick={() =>
          openHistory(
            historyPath({ kind: 'edition', series: 'esc', year: realShowYear }),
          )
        }
      >
        {tHistory('waysIn.realResults')}
      </Button>
    );

  // After a Quick result: the same votes, given one by one.
  const watchButton =
    canWatchQuickResult &&
    (variant === 'stripe' ? (
      <Button
        variant="surface"
        size="md"
        title={tQuick('watchItAnyway')}
        aria-label={tQuick('watchItAnyway')}
        Icon={<Eye className="size-[18px]" />}
        onClick={watchQuickResult}
      />
    ) : (
      <Button
        variant="surface"
        size="lg"
        className="w-full justify-center"
        Icon={<Eye className="size-[18px]" />}
        onClick={watchQuickResult}
      >
        {tQuick('watchItAnyway')}
      </Button>
    ));

  const stageSelect = showStageSelect && viewedStage && (
    <StageSelect
      value={viewedStage.id}
      stages={eventStages}
      onChange={showStage}
      size={variant === 'stripe' ? 'md' : 'lg'}
    />
  );

  if (variant === 'column' && !compact) {
    return (
      <aside className="dp-sim-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-[16px]">
        {winner ? (
          <WindowFrame
            windowClassName={WINDOW_CLASS}
            country={winner}
            title={title}
            caption={caption}
            detail={
              goesToLine ? (
                <>
                  {songLine && <span className="block">{songLine}</span>}
                  <span className="block font-bold text-white">
                    {goesToLine}
                  </span>
                </>
              ) : (
                songLine
              )
            }
          />
        ) : (
          <div className="dp-sim-caption !border-t-0 px-4 py-4">
            <p className="text-[19px] font-extrabold leading-tight text-white">
              {title}
            </p>
          </div>
        )}
        <div className="flex flex-col gap-3 p-4">
          {viewScoreboardButton}
          {watchButton}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="surface"
              size="lg"
              className="justify-center"
              Icon={<ChartBar className="size-[18px]" />}
              onClick={() => setStatsOpen(true)}
              shortcut="stats"
            >
              {t('phaseActions.viewStats')}
            </Button>
            <Button
              variant="surface"
              size="lg"
              className="justify-center"
              Icon={<Share2 className="size-[18px]" />}
              onClick={onShare}
              shortcut="share"
            >
              {t('header.share')}
            </Button>
          </div>
          {qualifiersButton}
          {stageSelect}
          {nqToggle}
          {(continueButton || nextYearButton || seasonButtons) && (
            <div className="mt-auto flex flex-col gap-2 pt-1">
              {!continueButton && whatIfButton}
              {!continueButton && makeSeasonButton}
              {stageSetupButton}
              {continueButton || nextYearButton || seasonButtons}
            </div>
          )}
        </div>
        {statsModal}
      </aside>
    );
  }

  const statsButton = (
    <Button
      variant="surface"
      size={variant === 'stripe' ? 'md' : 'lg'}
      title={t('phaseActions.viewStats')}
      aria-label={t('phaseActions.viewStats')}
      Icon={<ChartBar className="size-[18px]" />}
      onClick={() => setStatsOpen(true)}
      shortcut="stats"
    />
  );
  const shareButton = (
    <Button
      variant="surface"
      size={variant === 'stripe' ? 'md' : 'lg'}
      title={t('header.share')}
      aria-label={t('header.share')}
      Icon={<Share2 className="size-[18px]" />}
      onClick={onShare}
      shortcut="share"
    />
  );
  const summary = (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {winner && (
        <img
          src={getFlagPath(winner, 'big-rectangle')}
          onError={(e) => handleFlagError(e.currentTarget, winner)}
          alt=""
          className="h-[31px] w-[46px] shrink-0 rounded-[5px] object-cover ring-1 ring-white/20"
        />
      )}
      <div className="min-w-0">
        <p className="truncate text-[16px] font-extrabold uppercase leading-tight text-white">
          {winner ? title : <span className="normal-case">{title}</span>}
        </p>
        {caption && (
          <p className="truncate text-[12.5px] font-semibold text-white/75">
            {caption}
          </p>
        )}
        {/* The stripe keeps its height: only the sheet adds the song. */}
        {songLine && variant !== 'stripe' && (
          <p className="truncate text-[12.5px] font-semibold text-white/75">
            {songLine}
          </p>
        )}
        {goesToLine && variant !== 'stripe' && (
          <p className="truncate text-[12.5px] font-bold text-white">
            {goesToLine}
          </p>
        )}
      </div>
    </div>
  );

  if (variant === 'stripe') {
    return (
      <>
        {summary}
        {stageSelect && <div className="w-[180px]">{stageSelect}</div>}
        {nqToggle}
        {watchButton}
        {statsButton}
        {shareButton}
        {qualifiersButton}
        {stageSetupButton}
        {continueButton && <div className="shrink-0">{continueButton}</div>}
        {whatIfButton}
        {realResultsButton}
        {makeSeasonButton}
        {nextYearButton}
        {seasonButtons}
        {viewScoreboardButton && (
          <div className="shrink-0">{viewScoreboardButton}</div>
        )}
        {trailing}
        {statsModal}
      </>
    );
  }

  const sheetLayout = (
    <div className="flex flex-col gap-3">
      {compact ? (
        // The narrow column: the winner's line gets the width, Stats and
        // Share go under it with their labels.
        <>
          {summary}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="surface"
              size="lg"
              className="justify-center"
              Icon={<ChartBar className="size-[18px]" />}
              onClick={() => setStatsOpen(true)}
              shortcut="stats"
            >
              {t('phaseActions.viewStats')}
            </Button>
            <Button
              variant="surface"
              size="lg"
              className="justify-center"
              Icon={<Share2 className="size-[18px]" />}
              onClick={onShare}
              shortcut="share"
            >
              {t('header.share')}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-2">
          {summary}
          {statsButton}
          {shareButton}
          {qualifiersButton}
        </div>
      )}
      {compact && qualifiersButton}
      {(stageSelect || nqToggle) && (
        <div className="grid grid-cols-2 gap-2 [&>*]:min-w-0">
          {stageSelect}
          {nqToggle}
        </div>
      )}
      {watchButton}
      {sharesRow && continueButton ? (
        <div className="flex gap-2.5">
          {stageSetupButton}
          {continueButton}
        </div>
      ) : (
        <>
          {stageSetupButton}
          {continueButton}
        </>
      )}
      {viewScoreboardButton}
      {whatIfButton}
      {realResultsButton}
      {makeSeasonButton}
      {nextYearButton}
      {seasonButtons}
      {statsModal}
    </div>
  );

  return compact ? (
    <aside className="dp-sim-panel flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[16px] p-3">
      {sheetLayout}
    </aside>
  ) : (
    sheetLayout
  );
};

export default ResultsPanel;
