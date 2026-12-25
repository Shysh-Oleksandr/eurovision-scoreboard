'use client';
import { BarChart3, CircleHelp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId } from 'react';

import { STILL_FITS_FROM_CLUE } from '../daily/clues';
import { DAILY_LEVELS, DailyLevel } from '../daily/pools';
import { statsOf } from '../daily/progress';
import { buildShareText, shareRows } from '../daily/share';
import { TriviaView, useTriviaStore } from '../triviaStore';
import { DailyPuzzle, useDailyPuzzle } from '../useDailyPuzzle';
import { useTriviaText } from '../useTriviaText';

import DailyResult from './DailyResult';
import PuzzlePlay from './PuzzlePlay';
import QuizView from './QuizView';
import RoadView from './RoadView';
import { TriviaHelpDialog, TriviaStatsDialog } from './TriviaDialogs';
import YearsView from './YearsView';

import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import { useReplayRealShow } from '@/components/setup/hooks/useReplayRealShow';
import { shareText } from '@/helpers/fileActions';
import { toast } from '@/helpers/toast';

type Ready = Extract<DailyPuzzle, { status: 'ready' }>;

const HEADER_BUTTON =
  'grid size-11 flex-none place-items-center rounded-xl text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

/** Today's puzzle at the chosen level, once the data is in. */
const Puzzle: React.FC<{ puzzle: Ready; onCloseAll: () => void }> = ({
  puzzle,
  onCloseAll,
}) => {
  const t = useTranslations('trivia');
  const introSeen = useTriviaStore((s) => s.introSeen);
  const markIntroSeen = useTriviaStore((s) => s.markIntroSeen);
  const setHelpOpen = useTriviaStore((s) => s.setHelpOpen);
  const setLevel = useTriviaStore((s) => s.setLevel);
  const openRoad = useTriviaStore((s) => s.openRoad);
  const { replay } = useReplayRealShow();
  const levelsId = useId();
  const { game, answer, index } = puzzle;
  const levelName = (level: DailyLevel) => t(`levels.${level}`);
  const nextLevel = DAILY_LEVELS.find(
    (level) => level !== puzzle.level && puzzle.levels[level].kind !== 'done',
  );

  // Finishing a puzzle is the end of the first look's explanation.
  useEffect(() => {
    if (game.finished) markIntroSeen();
  }, [game.finished, markIntroSeen]);

  const share = async () => {
    const title =
      game.points && game.points > 0
        ? t('share.title', {
            puzzle: puzzle.puzzle,
            level: levelName(puzzle.level),
            points: game.points,
          })
        : t('share.titleNul', {
            puzzle: puzzle.puzzle,
            level: levelName(puzzle.level),
          });
    const body = buildShareText(
      title,
      shareRows(game.guesses, answer, (id) => index.byId.get(id)),
    );

    try {
      const result = await shareText(body);

      if (result === 'copied') toast.success(t('share.copied'));
      if (result === 'unsupported') toast.error(t('share.failed'));
    } catch {
      toast.error(t('share.failed'));
    }
  };

  const replayFinal = () => {
    onCloseAll();
    replay(undefined, answer.year);
  };

  return (
    <PuzzlePlay
      index={index}
      search={puzzle.search}
      pool={puzzle.pool}
      answer={answer}
      clues={puzzle.clues}
      guesses={puzzle.guesses}
      game={game}
      fitsFrom={STILL_FITS_FROM_CLUE[puzzle.level]}
      onGuess={puzzle.guess}
      top={
        <div className="mb-3 flex flex-col gap-2">
          <span id={levelsId} className="sr-only">
            {t('levels.label')}
          </span>
          <SegmentedTabs
            ariaLabelledBy={levelsId}
            large
            className="!flex w-full"
            value={puzzle.level}
            onChange={setLevel}
            tabs={DAILY_LEVELS.map((value) => {
              const state = puzzle.levels[value];

              return {
                value,
                label: (
                  <span className="flex items-center justify-center gap-1.5">
                    {levelName(value)}
                    {state.kind === 'done' && (
                      <span className="tabular-nums text-accent">
                        {state.points}
                      </span>
                    )}
                  </span>
                ),
              };
            })}
          />
          <p className="text-[12.5px] font-semibold text-white/65">
            {t('levels.hint', {
              level: levelName(puzzle.level),
              hint: t(`levels.${puzzle.level}Hint`),
            })}
          </p>
        </div>
      }
      intro={
        !game.finished &&
        !introSeen &&
        puzzle.guesses.length === 0 && (
          <p className="mt-3 text-[13px] font-semibold leading-[1.45] text-white/75">
            {t('board.intro')}{' '}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="font-bold text-accent underline underline-offset-[3px]"
            >
              {t('board.introLink')}
            </button>
          </p>
        )
      }
      result={
        <DailyResult
          index={index}
          answer={answer}
          game={game}
          streak={puzzle.streak}
          onShare={share}
          onReplay={replayFinal}
          onOpenRoad={openRoad}
          nextLevel={
            nextLevel
              ? {
                  name: levelName(nextLevel),
                  onPlay: () => setLevel(nextLevel),
                }
              : undefined
          }
        />
      }
    />
  );
};

/** What shows before the puzzle: loading, offline, not started yet. */
const Notice: React.FC<{
  puzzle: Exclude<DailyPuzzle, { status: 'ready' }>;
}> = ({ puzzle }) => {
  const t = useTranslations('trivia');
  const text = useTriviaText();

  if (puzzle.status === 'loading') {
    return (
      <p className="p-8 text-center text-[14px] font-semibold text-white/70">
        {t('state.loading')}
      </p>
    );
  }
  if (puzzle.status === 'before') {
    return (
      <p className="p-8 text-center text-[15px] font-bold text-white/85">
        {t('state.before', { date: text.longDate(puzzle.startsOn) })}
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 p-8 text-center">
      <p className="text-[14px] font-semibold text-white/75">
        {t('state.error')}
      </p>
      <Button
        variant="surface"
        size="lg"
        onClick={() => window.location.reload()}
      >
        {t('state.retry')}
      </Button>
    </div>
  );
};

/**
 * Trivia in the libraries' frame (full screen on phones), with four tabs:
 * Today (Guess the entry's three daily levels, `PuzzlePlay`), the Road
 * (`RoadView`), the Years (`YearsView`) and the Quiz (`QuizView`).
 * docs/trivia.md §8–11.
 */
const DailyModal: React.FC = () => {
  const t = useTranslations('trivia');
  const text = useTriviaText();
  const open = useTriviaStore((s) => s.dailyOpen);
  const closeDaily = useTriviaStore((s) => s.closeDaily);
  const setHelpOpen = useTriviaStore((s) => s.setHelpOpen);
  const setStatsOpen = useTriviaStore((s) => s.setStatsOpen);
  const level = useTriviaStore((s) => s.level);
  const view = useTriviaStore((s) => s.view);
  const setView = useTriviaStore((s) => s.setView);
  const results = useTriviaStore((s) => s.progress.results);
  const puzzle = useDailyPuzzle(level);
  const ready = puzzle.status === 'ready' ? puzzle : null;
  const tabs: { value: TriviaView; label: React.ReactNode }[] = [
    { value: 'daily', label: t('tabs.today') },
    { value: 'road', label: t('tabs.road') },
    { value: 'years', label: t('boards.tab') },
    { value: 'quiz', label: t('tabs.quiz') },
  ];

  return (
    <>
      <FramedModal
        isOpen={open}
        onClose={closeDaily}
        title={t('frameTitle')}
        titleEnd={
          ready && view === 'daily' ? (
            <span className="hidden whitespace-nowrap text-[13.5px] font-semibold text-white/65 2cols:inline">
              {text.puzzleLabel(ready.puzzle, ready.day)}
            </span>
          ) : undefined
        }
        headerEnd={
          ready && view !== 'quiz' ? (
            <>
              <button
                type="button"
                className={HEADER_BUTTON}
                aria-label={t('help')}
                onClick={() => setHelpOpen(true)}
              >
                <CircleHelp className="size-[22px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={HEADER_BUTTON}
                aria-label={t('stats')}
                onClick={() => setStatsOpen(true)}
              >
                <BarChart3 className="size-[22px]" aria-hidden="true" />
              </button>
            </>
          ) : undefined
        }
        tabs={{
          items: tabs,
          value: view,
          onChange: (value: TriviaView) => setView(value),
          placement: 'stack',
        }}
        widthClassName="2cols:!w-[min(100%,960px)] 2cols:!max-w-[960px]"
        heightClassName="2cols:!h-[calc(100dvh-120px)] 2cols:!max-h-[600px] 2cols:!min-h-[480px]"
        bodyScrolls={false}
        keepMounted
      >
        {view === 'quiz' ? (
          <QuizView />
        ) : view === 'years' ? (
          <YearsView onCloseAll={closeDaily} />
        ) : view === 'road' ? (
          <RoadView onCloseAll={closeDaily} />
        ) : puzzle.status === 'ready' ? (
          <Puzzle
            key={`${puzzle.level}-${puzzle.answer.id}`}
            puzzle={puzzle}
            onCloseAll={closeDaily}
          />
        ) : (
          <Notice puzzle={puzzle} />
        )}
      </FramedModal>
      {ready && (
        <TriviaStatsDialog
          streak={ready.streak}
          bestStreak={ready.bestStreak}
          stats={statsOf(results, level)}
          levelName={t(`levels.${level}`)}
          todayPoints={
            ready.levels[level].kind === 'done'
              ? (ready.levels[level] as { points: number }).points
              : null
          }
        />
      )}
      <TriviaHelpDialog />
    </>
  );
};

export default DailyModal;
