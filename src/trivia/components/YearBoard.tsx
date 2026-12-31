'use client';
import { BookOpen, ChevronLeft, History, LayoutList } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
  ROW_CLUE_ORDER,
  RowClue,
  boardProgressOf,
  boardRows,
  nextOpenRow,
  rowCandidates,
  rowCluesFor,
  rowGameState,
} from '../boards/board';
import { triviaCountryName } from '../countryNames';
import { regionOf } from '../regions';
import type { TriviaEntry, TriviaIndex } from '../triviaIndex';
import { useTriviaStore } from '../triviaStore';
import { useTriviaText } from '../useTriviaText';

import { TitleShape } from './ClueWindow';
import PointsStrip from './PointsStrip';
import TriviaRow from './TriviaRow';

import Button from '@/components/common/Button';
import { useReplayRealShow } from '@/components/setup/hooks/useReplayRealShow';
import { hasEditionHistory } from '@/data/history/editionHistory';
import { getFlagPath } from '@/helpers/getFlagPath';
import { openHistory } from '@/history/navigation';
import { historyPath } from '@/history/route';
import { playHaptic } from '@/native/haptics';

interface YearBoardProps {
  index: TriviaIndex;
  year: number;
  onBack: () => void;
  onCloseAll: () => void;
}

const LINK =
  'font-bold text-accent underline underline-offset-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

/** One empty object, so the store selector stays stable. */
const NO_RESULTS: Record<string, number> = {};
/** A row's clue as words (the title's shape draws its own). */
const useRowClueText = () => {
  const t = useTranslations('trivia');
  const text = useTriviaText();

  return function rowClueText(clue: RowClue): React.ReactNode {
    switch (clue.kind) {
      case 'region':
        return t('boards.clue.region', {
          region: text.regionName(clue.region),
        });
      case 'running':
        return t('result.stage', { running: clue.running, slots: clue.slots });
      case 'title':
        return <TitleShape words={clue.words} />;
      case 'initials':
        return clue.initials;
      case 'artist':
        return clue.artist;
      default:
        return clue.song;
    }
  };
};

/**
 * One final's scoreboard to complete: its rows by place, each showing its
 * place and points with the country hidden until found. The selected row's
 * clues, its points strip and the countries still to place sit in the sheet
 * (the left column on wider screens). A found row turns into the theme's
 * board row; the next open row is picked by itself.
 */
const YearBoard: React.FC<YearBoardProps> = ({
  index,
  year,
  onBack,
  onCloseAll,
}) => {
  const t = useTranslations('trivia');
  const text = useTriviaText();
  const clueText = useRowClueText();
  const results = useTriviaStore((s) => s.progress.boards ?? NO_RESULTS);
  const allGuesses = useTriviaStore((s) => s.boardGuesses);
  const boardGuess = useTriviaStore((s) => s.boardGuess);
  const { replay } = useReplayRealShow();
  const tHistory = useTranslations('history');
  const edition = index.editions.get(year);
  const rows = useMemo(() => boardRows(index, year), [index, year]);
  const progress = boardProgressOf(rows, results);
  const [selectedId, setSelectedId] = useState<string | undefined>(
    () => nextOpenRow(rows, results)?.id,
  );
  const [picked, setPicked] = useState<number | null>(null);
  const [last, setLast] = useState<{ entry: TriviaEntry; points: number }>();
  const selectedRef = useRef<HTMLLIElement>(null);
  const selected = rows.find((entry) => entry.id === selectedId);
  const guesses = selected ? allGuesses[selected.id] ?? [] : [];
  const game = selected ? rowGameState(selected, guesses) : null;
  const clues = selected ? rowCluesFor(index, selected) : [];
  const newest = game ? Math.min(game.cluesShown, clues.length) - 1 : 0;
  const shown = picked !== null && picked <= newest ? picked : newest;
  const selectedDone = selected ? results[selected.id] !== undefined : false;
  const candidates = selected ? rowCandidates(rows, results, guesses) : [];
  const clueLabels = ROW_CLUE_ORDER.map((kind) => ({
    short: t(`boards.clue.short.${kind}`),
    name: t(`boards.clue.name.${kind}`),
  }));
  const shared = (entry: TriviaEntry) =>
    rows.some(
      (other) =>
        other.id !== entry.id && other.final?.place === entry.final?.place,
    );

  useEffect(() => setPicked(null), [selectedId, game?.misses]);
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  if (!edition) return null;

  const guess = (id: string | null) => {
    if (!selected || !game || game.finished) return;
    const after = rowGameState(selected, [...guesses, id]);

    boardGuess(selected.id, id);
    if (!after.finished) {
      playHaptic({ id: 'selection' });

      return;
    }
    playHaptic(after.solved ? { id: 'success' } : { id: 'nulPoints' });
    setLast({ entry: selected, points: after.points ?? 0 });
    const next = nextOpenRow(
      rows,
      { ...results, [selected.id]: 0 },
      selected.id,
    );

    setSelectedId(next?.id);
  };

  const question = (entry: TriviaEntry) =>
    t(shared(entry) ? 'boards.questionShared' : 'boards.question', {
      place: text.ordinal(entry.final?.place ?? 0),
      points: entry.final?.points ?? 0,
    });

  return (
    <div className="flex min-h-0 flex-1 flex-col 2cols:grid 2cols:grid-cols-[minmax(340px,376px)_minmax(0,1fr)] 2cols:gap-5 2cols:p-5 2cols:pt-4">
      <div className="order-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pb-3 pt-3 narrow-scrollbar 2cols:order-2 2cols:px-0 2cols:pb-0 2cols:pt-0">
        <div className="mb-2 flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="-ml-1.5 flex flex-none items-center gap-0.5 rounded-lg px-1.5 py-1 text-[13px] font-bold text-white/75 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            {t('boards.back')}
          </button>
        </div>
        <h3 className="text-[19px] font-extrabold tracking-[-0.02em]">
          {t('boards.title', { year, city: edition.city })}
        </h3>
        <p className="mb-3 mt-0.5 text-[12.5px] font-semibold text-white/65">
          {t('boards.progress', {
            done: progress.done,
            rows: progress.rows,
            points: progress.points,
          })}
        </p>
        <ol className="flex flex-col gap-1.5">
          {rows.map((entry) => {
            const result = results[entry.id];
            const isSelected = entry.id === selectedId;

            return (
              <li
                key={entry.id}
                ref={isSelected ? selectedRef : undefined}
                className="grid grid-cols-[28px_minmax(0,1fr)] items-center gap-1.5"
              >
                <span className="text-center text-[13px] font-extrabold tabular-nums text-white/70">
                  {entry.final?.place}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playHaptic({ id: 'selection' });
                    setSelectedId(entry.id);
                  }}
                  aria-label={
                    result === undefined
                      ? question(entry)
                      : `${entry.final?.place}. ${triviaCountryName(
                          entry.code,
                        )}`
                  }
                  aria-pressed={isSelected}
                  className={`block min-w-0 rounded-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                    isSelected ? 'ring-2 ring-accent' : ''
                  }`}
                >
                  {result === undefined ? (
                    <span className="flex h-8 items-center overflow-hidden rounded-full border border-dashed border-white/25 md:h-9">
                      <span className="flex-1 px-4 text-[13px] font-bold text-white/45">
                        ?
                      </span>
                      <span className="grid h-full min-w-[48px] place-items-center bg-white/[0.08] px-2 text-[13px] font-bold tabular-nums text-white/85">
                        {entry.final?.points}
                      </span>
                    </span>
                  ) : (
                    <span
                      className={
                        last?.entry.id === entry.id
                          ? 'dp-trivia-land block'
                          : 'block'
                      }
                    >
                      <TriviaRow
                        code={entry.code}
                        cap={entry.final?.points ?? 0}
                        tone={result > 0 ? 'jury' : 'out'}
                      />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <aside className="dp-trivia-sheet order-2 flex [&>*]:shrink-0 max-h-[60dvh] flex-none flex-col gap-3 overflow-y-auto rounded-t-[22px] border-t border-white/15 bg-p-800 px-3 pb-[calc(14px+var(--modal-safe-bottom,0px))] pt-3 narrow-scrollbar 2cols:order-1 2cols:max-h-none 2cols:min-h-0 2cols:rounded-[14px] 2cols:border 2cols:border-white/10 2cols:bg-p-950 2cols:p-3">
        {last && (
          <p className="text-[13px] font-bold text-white/80" aria-live="polite">
            {last.points > 0
              ? t('boards.found', {
                  country: triviaCountryName(last.entry.code),
                  points: last.points,
                })
              : t('boards.missed', {
                  country: triviaCountryName(last.entry.code),
                })}
          </p>
        )}

        {!selected && progress.complete && (
          <div className="flex flex-col gap-3">
            <h3 className="text-[22px] font-extrabold tracking-[-0.02em]">
              {t('boards.complete')}
            </h3>
            <p className="text-[14px] font-semibold text-white/80">
              {t('boards.completeSummary', {
                points: progress.points,
                best: progress.best,
                found: progress.found,
                rows: progress.rows,
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              {hasEditionHistory(year) && (
                <Button
                  variant="surface"
                  size="lg"
                  className="justify-center normal-case"
                  onClick={() => {
                    onCloseAll();
                    replay(undefined, year);
                  }}
                  Icon={<History className="size-[18px]" aria-hidden="true" />}
                >
                  {t('result.replay')}
                </Button>
              )}
              <Button
                variant="surface"
                size="lg"
                className="justify-center normal-case"
                onClick={() =>
                  openHistory(
                    historyPath({ kind: 'edition', series: 'esc', year }),
                  )
                }
                Icon={<BookOpen className="size-[18px]" aria-hidden="true" />}
              >
                {tHistory('waysIn.see')}
              </Button>
              <Button
                variant="surface"
                size="lg"
                className="justify-center normal-case"
                onClick={onBack}
                Icon={<LayoutList className="size-[18px]" aria-hidden="true" />}
              >
                {t('boards.back')}
              </Button>
            </div>
          </div>
        )}

        {selected && selectedDone && (
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-white/70">
              {question(selected)}
            </p>
            <TriviaRow
              code={selected.code}
              cap={results[selected.id] ?? 0}
              tone={(results[selected.id] ?? 0) > 0 ? 'douze' : 'out'}
            />
            <span className="truncate pl-3 text-[12px] font-semibold text-white/60">
              {selected.artist}, {selected.song}
            </span>
            {nextOpenRow(rows, results, selected.id) && (
              <button
                type="button"
                className={`self-start text-[13px] ${LINK}`}
                onClick={() =>
                  setSelectedId(nextOpenRow(rows, results, selected.id)?.id)
                }
              >
                {t('boards.nextRow')}
              </button>
            )}
          </div>
        )}

        {selected && !selectedDone && game && (
          <>
            <p className="px-0.5 text-[15px] font-extrabold leading-snug">
              {question(selected)}
            </p>
            <div className="overflow-hidden rounded-[14px] border border-white/10 bg-p-900">
              <div className="flex items-center gap-2 px-3.5 pt-3 text-[12.5px] font-bold text-white/70">
                {t('clue.heading', {
                  n: shown + 1,
                  total: ROW_CLUE_ORDER.length,
                  name: t(`boards.clue.name.${clues[shown].kind}`),
                })}
              </div>
              <div
                key={`${selected.id}-${shown}`}
                className="dp-trivia-clue flex min-h-[64px] flex-col justify-end px-3.5 pb-3 pt-1 text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em] text-balance"
              >
                {clueText(clues[shown])}
              </div>
              <div className="border-t border-white/10 bg-black/15">
                <PointsStrip
                  game={game}
                  selected={shown}
                  clues={clueLabels}
                  onSelect={(i) => {
                    playHaptic({ id: 'selection' });
                    setPicked(i);
                  }}
                />
              </div>
            </div>
            {guesses.some((id) => id !== null) && (
              <div className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold text-white/60">
                {t('boards.notThese')}
                {guesses
                  .filter((id): id is string => id !== null)
                  .map((id) => {
                    const entry = index.byId.get(id);
                    const near =
                      entry && regionOf(entry.code) === regionOf(selected.code);

                    return entry ? (
                      <span
                        key={id}
                        title={
                          near
                            ? t('marks.country.near')
                            : t('marks.country.miss')
                        }
                        className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 line-through ${
                          near
                            ? 'text-accent shadow-[inset_0_0_0_1.5px_var(--accent)]'
                            : 'bg-white/[0.07]'
                        }`}
                      >
                        {triviaCountryName(entry.code)}
                      </span>
                    ) : null;
                  })}
              </div>
            )}
            <div className="flex items-center justify-between gap-3 px-0.5 text-[13px] font-semibold text-white/70">
              <span>{t('boards.pick', { points: game.atStake ?? 0 })}</span>
              <button
                type="button"
                className={LINK}
                onClick={() => guess(null)}
              >
                {t('search.skip')}
              </button>
            </div>
            <ul className="grid grid-cols-2 gap-1.5 xs:grid-cols-3 2cols:grid-cols-2">
              {candidates.map((entry) => (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => guess(entry.id)}
                    className="flex w-full items-center gap-2 rounded-lg border border-white/10 bg-white/[0.06] px-2 py-1.5 text-left text-[13px] font-bold hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <img
                      src={getFlagPath(entry.code)}
                      alt=""
                      width={24}
                      height={16}
                      loading="lazy"
                      className="h-4 w-6 flex-none rounded-[2px] object-cover"
                    />
                    <span className="truncate">
                      {triviaCountryName(entry.code)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
};

export default YearBoard;
