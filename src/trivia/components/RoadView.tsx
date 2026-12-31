'use client';
import {
  BookOpen,
  Check,
  ChevronLeft,
  History,
  Lock,
  Play,
  Route,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { cluesFor } from '../daily/clues';
import { DAILY_POINTS, DailyGuess, dailyGameState } from '../daily/game';
import {
  Road,
  RoadStage,
  RoadState,
  nextTileAfter,
  openAtOf,
  roadStateOf,
  roadStillFitsFrom,
} from '../road/road';
import { useTriviaStore } from '../triviaStore';
import { RoadData, useRoad } from '../useRoad';

import { AnswerFacts } from './DailyResult';
import PointsStrip from './PointsStrip';
import PuzzlePlay from './PuzzlePlay';
import TriviaRow from './TriviaRow';

import Button from '@/components/common/Button';
import { getSpecialBackgroundStyle } from '@/components/countryItem/utils/gradientUtils';
import { useReplayRealShow } from '@/components/setup/hooks/useReplayRealShow';
import { hasEditionHistory } from '@/data/history/editionHistory';
import { entrySegmentOf } from '@/history/editionsData';
import { openHistory } from '@/history/navigation';
import { historyPath } from '@/history/route';
import { playHaptic } from '@/native/haptics';
import { useGeneralStore } from '@/state/generalStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

type Ready = Extract<RoadData, { status: 'ready' }>;

/* The road's geometry: tiles on a zig-zag, one step across and down each. */
const STEP_X = 46;
const STEP_Y = 46;
const PAD = 40;
const OFFSETS = [0, 1, 2, 1, 0, -1, -2, -1];
/** A closed stage shows the outline of its first tiles only. */
const PREVIEW = 3;

const offsetOf = (number: number) =>
  OFFSETS[(number - 1) % OFFSETS.length] ?? 0;

const NO_RESULTS: Record<string, number> = {};
const NO_GUESSES: DailyGuess[] = [];

/** A tile's guesses: kept on this device, or rebuilt from its points. */
const guessesOf = (
  kept: DailyGuess[] | undefined,
  answerId: string,
  points: number | undefined,
): DailyGuess[] => {
  if (kept) return kept;
  if (points === undefined) return NO_GUESSES;

  const misses =
    points > 0
      ? (DAILY_POINTS as readonly number[]).indexOf(points)
      : DAILY_POINTS.length;

  return [
    ...Array.from({ length: misses }, () => null),
    ...(points > 0 ? [answerId] : []),
  ];
};

/* ---------- pieces ---------- */

/** The points strip's chip, carrying a chapter's points. */
const ChapterChip: React.FC<{
  points: number;
  tone: 'idle' | 'reached' | 'later';
  size?: 'lg' | 'md' | 'sm';
  award?: boolean;
}> = ({ points, tone, size = 'lg', award = false }) => {
  const { roundedCountryContainer: rounded } = useThemeSpecifics();
  const overrides = useGeneralStore((s) => s.customTheme?.overrides || null);
  const themeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );
  const box = {
    lg: 'size-[46px] text-[19px]',
    md: 'size-[34px] text-[14px]',
    sm: 'size-7 text-[13px]',
  }[size];
  const fill = {
    idle: 'bg-panelInfo-inactiveBg text-panelInfo-inactiveText',
    reached:
      'bg-countryItem-douzePointsBg text-countryItem-douzePointsText shadow-[0_6px_16px_rgba(0,0,0,0.35)]',
    later:
      'bg-transparent text-white/55 shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.16)]',
  }[tone];

  return (
    <span
      aria-hidden="true"
      className={`grid flex-none place-items-center font-extrabold tabular-nums ${box} ${fill} ${
        rounded ? 'rounded-full' : 'rounded-[6px]'
      } ${award ? 'dp-road-award' : ''}`}
      style={
        tone === 'idle'
          ? getSpecialBackgroundStyle(
              'bg-panelInfo-inactiveBg',
              overrides,
              themeYear,
            )
          : undefined
      }
    >
      {points}
    </span>
  );
};

const Bar: React.FC<{ value: number; thin?: boolean }> = ({ value, thin }) => (
  <span
    className={`block overflow-hidden rounded-full bg-white/10 ${
      thin ? 'h-[3px]' : 'h-[5px]'
    }`}
  >
    <span
      className="block h-full rounded-full bg-accent"
      style={{ width: `${Math.min(100, value * 100)}%` }}
    />
  </span>
);

type TileKind = 'open' | 'next' | 'done' | 'locked';

/** One diamond: flat, in the theme's colours and the board rows' corners. */
const RoadTile = React.forwardRef<
  HTMLButtonElement,
  {
    number: number;
    kind: TileKind;
    points?: number;
    index: number;
    rounded: boolean;
    landed?: boolean;
    onPlay?: () => void;
  }
>(({ number, kind, points, index, rounded, landed, onPlay }, ref) => {
  const t = useTranslations('trivia.road');
  const corner = rounded ? 'rounded-[13px]' : 'rounded-[4px]';
  // The face's colour; its side is the same colour, darker, a few pixels
  // lower, so a tile stands up off the page like a block.
  const colour = {
    open: 'bg-p-700',
    next: 'bg-accent',
    done:
      points === 12
        ? 'bg-countryItem-douzePointsBg'
        : points === 0
        ? 'bg-countryItem-unqualifiedPointsBg'
        : 'bg-countryItem-juryPointsBg',
    locked: 'bg-transparent',
  }[kind];
  const size = kind === 'next' ? 'inset-2' : 'inset-3';
  const solid = kind !== 'locked';
  const ink =
    kind === 'done'
      ? points === 12
        ? 'text-countryItem-douzePointsText text-[19px]'
        : points === 0
        ? 'text-countryItem-unqualifiedPointsText text-[16px]'
        : 'text-countryItem-juryPointsText text-[16px]'
      : 'text-white/90 text-[15px]';
  const label =
    kind === 'done'
      ? t('tileDone', { n: number, points: points ?? 0 })
      : kind === 'next'
      ? t('tileNext', { n: number })
      : kind === 'locked'
      ? t('tileLocked', { n: number })
      : t('tile', { n: number });

  return (
    <button
      ref={ref}
      type="button"
      disabled={kind === 'locked'}
      onClick={onPlay}
      aria-label={label}
      className={`group absolute -ml-[39px] -mt-[39px] grid size-[78px] place-items-center focus-visible:outline-none disabled:cursor-default ${
        landed ? 'dp-road-drop' : ''
      }`}
      style={{
        left: `calc(50% + ${offsetOf(number) * STEP_X}px)`,
        top: PAD + index * STEP_Y,
      }}
    >
      {solid && (
        <span
          aria-hidden="true"
          className={`absolute translate-y-[8px] rotate-45 brightness-[0.5] ${size} ${corner} ${colour} ${
            kind === 'next'
              ? 'shadow-[0_8px_16px_rgba(0,0,0,0.4)]'
              : 'shadow-[0_6px_10px_rgba(0,0,0,0.3)]'
          }`}
        />
      )}
      <span
        aria-hidden="true"
        className={`absolute rotate-45 transition-transform duration-150 ${size} ${corner} ${colour} ${
          solid
            ? 'shadow-[inset_0_1.5px_0_rgba(255,255,255,0.22)] group-hover:-translate-y-0.5 group-active:translate-y-[6px]'
            : 'shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.1)]'
        } group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-[3px] group-focus-visible:outline-white`}
      />
      {kind === 'next' ? (
        <span
          aria-hidden="true"
          className="relative flex flex-col items-center gap-px text-accent-ink transition-transform duration-150 group-hover:-translate-y-0.5 group-active:translate-y-[6px]"
        >
          <Play className="ml-0.5 size-5 fill-current" strokeWidth={2} />
          <span className="text-[12px] font-extrabold leading-none tabular-nums">
            {number}
          </span>
        </span>
      ) : kind !== 'locked' ? (
        <span
          aria-hidden="true"
          className={`relative font-extrabold tabular-nums tracking-[-0.01em] transition-transform duration-150 group-hover:-translate-y-0.5 group-active:translate-y-[6px] ${ink}`}
        >
          {kind === 'done' ? points : number}
        </span>
      ) : null}
    </button>
  );
});

RoadTile.displayName = 'RoadTile';

/** A stage's tiles on the trail; the travelled part in the accent. */
const StageRoad: React.FC<{
  stage: RoadStage;
  results: Record<string, number>;
  next: string | null;
  locked?: boolean;
  rounded: boolean;
  landed: string | null;
  nextRef: React.Ref<HTMLButtonElement>;
  onPlay: (id: string) => void;
}> = ({ stage, results, next, locked, rounded, landed, nextRef, onPlay }) => {
  const ids = locked ? stage.ids.slice(0, PREVIEW) : stage.ids;
  const height = PAD + (ids.length - 1) * STEP_Y + 44;
  const points = ids.map(
    (_, i) => `${offsetOf(stage.first + i) * STEP_X},${PAD + i * STEP_Y}`,
  );
  let reach = -1;

  ids.forEach((id, i) => {
    if (results[id] !== undefined || id === next) reach = i;
  });

  return (
    <div className="relative" style={{ height }}>
      <svg
        aria-hidden="true"
        className="absolute left-1/2 top-0 overflow-visible"
        width="1"
        height={height}
      >
        <polyline
          points={points.join(' ')}
          fill="none"
          className="stroke-white/[0.16]"
          strokeWidth="3"
          strokeDasharray="1 9"
          strokeLinecap="round"
        />
        {reach > 0 && (
          <polyline
            points={points.slice(0, reach + 1).join(' ')}
            fill="none"
            className="stroke-accent/75"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
      {ids.map((id, i) => {
        const done = results[id];
        const kind: TileKind = locked
          ? 'locked'
          : done !== undefined
          ? 'done'
          : id === next
          ? 'next'
          : 'open';

        return (
          <RoadTile
            key={id}
            ref={kind === 'next' ? nextRef : undefined}
            number={stage.first + i}
            kind={kind}
            points={done}
            index={i}
            rounded={rounded}
            landed={id === landed}
            onPlay={() => onPlay(id)}
          />
        );
      })}
    </div>
  );
};

const StageHeader: React.FC<{
  road: Road;
  stage: RoadStage;
  state: RoadState;
}> = ({ road, stage, state }) => {
  const t = useTranslations('trivia.road');
  const own = state.stages[stage.index];
  const prev = road.stages[stage.index - 1];
  const title =
    stage.chapter === null
      ? t('bonus', { year: stage.label })
      : t('stage', { n: stage.label });

  return (
    <p
      className={`mx-3 mb-1 mt-5 flex items-center gap-2 text-[13.5px] font-extrabold ${
        own.open ? '' : 'text-white/70'
      }`}
    >
      {!own.open && (
        <Lock className="size-[15px] text-white/55" aria-hidden="true" />
      )}
      <span className="whitespace-nowrap">{title}</span>
      <span className="h-px min-w-3 flex-1 bg-white/10" aria-hidden="true" />
      <span className="flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-bold tabular-nums text-white/70">
        {own.open ? (
          own.done === stage.ids.length ? (
            <>
              <Check
                className="size-[15px] text-accent"
                strokeWidth={2.6}
                aria-hidden="true"
              />
              {t('stageFull', { total: stage.ids.length, points: own.points })}
            </>
          ) : (
            t('count', { done: own.done, total: stage.ids.length })
          )
        ) : (
          prev &&
          t('opensAt', {
            need: openAtOf(prev.ids.length),
            size: prev.ids.length,
            stage: prev.label,
          })
        )}
      </span>
    </p>
  );
};

/* ---------- the map ---------- */

const RoadMap: React.FC<{ data: Ready }> = ({ data }) => {
  const t = useTranslations('trivia.road');
  const { road } = data;
  const results = useTriviaStore((s) => s.progress.road ?? NO_RESULTS);
  const setRoadTile = useTriviaStore((s) => s.setRoadTile);
  const roadAwarded = useTriviaStore((s) => s.roadAwarded);
  const setRoadAwarded = useTriviaStore((s) => s.setRoadAwarded);
  const landed = useTriviaStore((s) => s.roadLanded);
  const clearRoadLanded = useTriviaStore((s) => s.clearRoadLanded);
  const { roundedCountryContainer: rounded } = useThemeSpecifics();
  const state = useMemo(() => roadStateOf(road, results), [road, results]);
  const [picked, setPicked] = useState<number | null>(null);
  const shown = picked ?? state.current;
  const scrollRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Chapters reached since the map was last seen get their award, once.
  const awardFrom = useRef(roadAwarded);
  const reachedCount = state.chapters.filter((c) => c.reached).length;
  const landedOnOpen = useRef(landed);

  useEffect(() => {
    if (reachedCount > awardFrom.current) playHaptic({ id: 'douzeHit' });
    if (reachedCount !== roadAwarded) setRoadAwarded(reachedCount);
    // Only on opening: the award belongs to coming back to the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (landed) clearRoadLanded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open on the next tile, a little under the middle.
  useEffect(() => {
    const box = scrollRef.current;
    const tile = nextRef.current;

    if (!box || !tile) return;
    const offset =
      tile.getBoundingClientRect().top -
      box.getBoundingClientRect().top +
      box.scrollTop;

    box.scrollTop = Math.max(0, offset - box.clientHeight * 0.55);
  }, [shown]);

  const play = (id: string) => {
    playHaptic({ id: 'selection' });
    setRoadTile(id);
  };

  const chapterName = (c: number) =>
    t('chapterName', { points: road.chapters[c].points });
  const chipTone = (c: number) =>
    state.chapters[c].reached
      ? 'reached'
      : c === state.current
      ? 'idle'
      : c < state.current
      ? 'idle'
      : 'later';
  const award = (c: number) =>
    state.chapters[c].reached && c >= awardFrom.current;
  const total = (c: number) =>
    road.chapters[c].stages.reduce((n, s) => n + road.stages[s].ids.length, 0);

  const chapterHeader = (c: number) => {
    const own = state.chapters[c];

    return (
      <div className="mx-0.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-[14px] border border-white/10 bg-p-950 px-4 pb-3 pt-3.5 2cols:mx-0">
        <ChapterChip
          points={road.chapters[c].points}
          tone={chipTone(c)}
          award={award(c)}
        />
        <div className="min-w-0">
          <h3 className="text-[17px] font-extrabold tracking-[-0.015em]">
            {own.reached
              ? t('reached', { name: chapterName(c) })
              : chapterName(c)}
          </h3>
          <p className="mt-0.5 text-[12.5px] font-semibold leading-snug text-white/70">
            {t(`chapters.c${c + 1}`)}
          </p>
        </div>
        <span className="whitespace-nowrap text-[13px] font-bold tabular-nums text-white/70">
          {t('count', { done: own.done, total: total(c) })}
        </span>
        <span className="col-span-3">
          <Bar value={own.done / total(c)} thin />
        </span>
      </div>
    );
  };

  const chapterStages = (c: number) => {
    const out: React.ReactNode[] = [];
    let previewShown = false;
    let restStages = 0;
    let restTiles = 0;

    road.chapters[c].stages.forEach((s) => {
      const stage = road.stages[s];

      if (state.stages[s].open) {
        out.push(
          <React.Fragment key={s}>
            <StageHeader road={road} stage={stage} state={state} />
            <StageRoad
              stage={stage}
              results={results}
              next={state.next}
              rounded={rounded}
              landed={landedOnOpen.current}
              nextRef={nextRef}
              onPlay={play}
            />
          </React.Fragment>,
        );
      } else if (!previewShown) {
        previewShown = true;
        out.push(
          <React.Fragment key={s}>
            <StageHeader road={road} stage={stage} state={state} />
            <StageRoad
              stage={stage}
              results={results}
              next={null}
              locked
              rounded={rounded}
              landed={null}
              nextRef={nextRef}
              onPlay={play}
            />
          </React.Fragment>,
        );
      } else {
        restStages += 1;
        restTiles += stage.ids.length;
      }
    });

    if (restStages > 0) {
      out.push(
        <p
          key="rest"
          className="mx-3 mt-1.5 border-t border-dashed border-white/15 pt-2.5 text-[12.5px] font-bold text-white/55"
        >
          {t('more', { tiles: restTiles, stages: restStages })}
        </p>,
      );
    }

    return out;
  };

  const foldedRow = (c: number) => (
    <button
      key={c}
      type="button"
      onClick={() => setPicked(c)}
      className="mx-0.5 grid w-[calc(100%-4px)] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[14px] border border-white/10 px-4 py-2.5 text-left hover:bg-white/[0.05] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent 2cols:hidden"
    >
      <ChapterChip
        points={road.chapters[c].points}
        tone={chipTone(c)}
        size="md"
      />
      <span className="min-w-0">
        <span className="block text-[15px] font-extrabold text-white/85">
          {state.chapters[c].reached
            ? t('reached', { name: chapterName(c) })
            : chapterName(c)}
        </span>
        <span className="block truncate text-[12px] font-semibold text-white/55">
          {t(`chapters.c${c + 1}`)}
        </span>
      </span>
      <span className="whitespace-nowrap text-[12.5px] font-bold tabular-nums text-white/60">
        {t('count', { done: state.chapters[c].done, total: total(c) })}
      </span>
    </button>
  );

  const bonus = road.stages.filter((stage) => stage.chapter === null);

  return (
    <div className="flex min-h-0 flex-1 flex-col 2cols:grid 2cols:grid-cols-[300px_minmax(0,1fr)] 2cols:gap-5 2cols:p-5 2cols:pt-4">
      <aside className="flex-none border-b border-white/10 2cols:flex 2cols:min-h-0 2cols:flex-col 2cols:gap-3 2cols:rounded-[14px] 2cols:border 2cols:bg-p-950 2cols:p-3.5">
        <div className="px-4 pb-3 pt-3 2cols:border-b 2cols:border-white/10 2cols:px-0.5 2cols:pt-0">
          <p className="flex items-baseline justify-between gap-3">
            <b className="text-[15px] font-extrabold tracking-[-0.01em]">
              {t.rich('puzzles', {
                done: state.done,
                total: road.total,
                rest: (chunks) => (
                  <span className="font-bold text-white/70">{chunks}</span>
                ),
              })}
            </b>
            <span className="text-[13px] font-bold tabular-nums text-white/70">
              {t('points', { points: state.points })}
            </span>
          </p>
          <span className="mt-2 block">
            <Bar value={state.done / road.total} />
          </span>
        </div>
        {/* Phones: the chapter you're in, pinned under the progress. */}
        <div className="flex items-center gap-2.5 border-t border-white/10 px-4 py-2 2cols:hidden">
          <ChapterChip
            points={road.chapters[state.current].points}
            tone={chipTone(state.current)}
            size="sm"
          />
          <b className="whitespace-nowrap text-[14px] font-extrabold">
            {chapterName(state.current)}
          </b>
          <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-white/55">
            {t(`chapters.c${state.current + 1}`)}
          </span>
          <span className="whitespace-nowrap text-[12.5px] font-bold tabular-nums text-white/70">
            {t('count', {
              done: state.chapters[state.current].done,
              total: total(state.current),
            })}
          </span>
        </div>
        {/* Wider screens: the ladder, 12 points at the top. */}
        <ol
          aria-label={t('ladder')}
          className="hidden min-h-0 flex-col gap-px overflow-y-auto narrow-scrollbar 2cols:flex"
        >
          {[...road.chapters].reverse().map((chapter) => {
            const c = chapter.index;
            const own = state.chapters[c];
            const active = c === shown;

            return (
              <li key={c}>
                <button
                  type="button"
                  onClick={() => setPicked(c)}
                  aria-current={active ? 'true' : undefined}
                  className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1 rounded-[11px] py-1 pl-1 pr-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                    active
                      ? 'bg-white/[0.11] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]'
                      : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <ChapterChip
                    points={chapter.points}
                    tone={chipTone(c)}
                    size="md"
                    award={award(c)}
                  />
                  <b
                    className={`text-[14px] font-extrabold ${
                      chipTone(c) === 'later' ? 'text-white/70' : ''
                    }`}
                  >
                    {chapterName(c)}
                  </b>
                  <span className="text-[12px] font-bold tabular-nums text-white/55">
                    {t('count', { done: own.done, total: total(c) })}
                  </span>
                  {c === state.current && (
                    <span className="col-span-2 col-start-2 pb-1">
                      <Bar value={own.done / total(c)} thin />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      </aside>
      <div
        ref={scrollRef}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-8 pt-3 narrow-scrollbar 2cols:px-1 2cols:pt-0"
      >
        {bonus.map((stage) => (
          <React.Fragment key={stage.index}>
            <StageHeader road={road} stage={stage} state={state} />
            <StageRoad
              stage={stage}
              results={results}
              next={state.next}
              rounded={rounded}
              landed={landedOnOpen.current}
              nextRef={nextRef}
              onPlay={play}
            />
          </React.Fragment>
        ))}
        <div className="flex flex-col gap-1.5">
          {road.chapters.slice(0, shown).map((chapter) =>
            // A chapter reached since the last visit shows in full, its chip
            // getting its points, above the one that opened.
            award(chapter.index) ? (
              <div key={chapter.index} className="mb-1.5">
                {chapterHeader(chapter.index)}
              </div>
            ) : (
              foldedRow(chapter.index)
            ),
          )}
        </div>
        <div className={shown > 0 ? 'mt-3 2cols:mt-0' : ''}>
          {chapterHeader(shown)}
          {chapterStages(shown)}
        </div>
        <div className="mt-4 flex flex-col gap-1.5">
          {road.chapters
            .slice(shown + 1)
            .map((chapter) => foldedRow(chapter.index))}
        </div>
      </div>
    </div>
  );
};

/* ---------- a tile's puzzle ---------- */

const RoadPuzzle: React.FC<{
  data: Ready;
  tileId: string;
  onCloseAll: () => void;
}> = ({ data, tileId, onCloseAll }) => {
  const t = useTranslations('trivia');
  const { road, index } = data;
  const results = useTriviaStore((s) => s.progress.road ?? NO_RESULTS);
  const kept = useTriviaStore((s) => s.roadGuesses[tileId]);
  const roadGuess = useTriviaStore((s) => s.roadGuess);
  const setRoadTile = useTriviaStore((s) => s.setRoadTile);
  const { replay } = useReplayRealShow();
  const tHistory = useTranslations('history');
  const answer = index.byId.get(tileId);
  const clues = useMemo(
    () => (answer ? cluesFor(index, answer) ?? [] : []),
    [index, answer],
  );
  const at = road.tiles.get(tileId);

  if (!answer || !at) return null;

  const stage = road.stages[at.stage];
  const guesses = guessesOf(kept, tileId, results[tileId]);
  const game = dailyGameState(guesses, tileId);
  const state = roadStateOf(road, results);
  const next = game.finished ? nextTileAfter(road, results, tileId) : null;
  const where =
    stage.chapter === null
      ? t('road.bonus', { year: stage.label })
      : t('road.where', {
          chapter: t('road.chapterName', {
            points: road.chapters[stage.chapter].points,
          }),
          stage: stage.label,
        });
  const after = road.stages[stage.index + 1];
  const own = state.stages[stage.index];
  const stageName =
    stage.chapter === null
      ? t('road.bonus', { year: stage.label })
      : t('road.stage', { n: stage.label });

  return (
    <PuzzlePlay
      key={tileId}
      index={index}
      search={data.search}
      pool={data.pool}
      answer={answer}
      clues={clues}
      guesses={guesses}
      game={game}
      fitsFrom={roadStillFitsFrom(stage.chapter)}
      onGuess={(guess) => roadGuess(tileId, guess)}
      top={
        <div className="mb-3">
          <button
            type="button"
            onClick={() => setRoadTile(null)}
            className="-ml-1.5 flex items-center gap-0.5 rounded-lg px-1.5 py-1 text-[13px] font-bold text-white/75 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            {t('road.back')}
          </button>
          <h3 className="text-[19px] font-extrabold tracking-[-0.02em]">
            {t('road.tile', { n: at.number })}
          </h3>
          <p className="text-[12.5px] font-semibold text-white/65">{where}</p>
        </div>
      }
      result={
        <div className="flex min-h-0 flex-col gap-3">
          <div className="rounded-xl border border-white/10 bg-black/25">
            <PointsStrip game={game} compact />
          </div>
          <div>
            <h3 className="text-[24px] font-extrabold leading-[1.15] tracking-[-0.02em] text-balance">
              {game.solved
                ? t('result.solved', {
                    n: game.guesses.length,
                    points: game.points ?? 0,
                  })
                : t('road.missed')}
            </h3>
            <div className="mt-3 flex flex-col gap-[3px]">
              <TriviaRow
                code={answer.code}
                tone={game.solved ? 'douze' : 'out'}
                cap={game.points ?? 0}
              />
              <span className="truncate pl-3 text-[12px] font-semibold text-white/60">
                {answer.artist}, {answer.song}.{' '}
                <b className="font-bold text-white/75">{answer.year}</b>
              </span>
            </div>
          </div>
          <AnswerFacts index={index} answer={answer} />
          <div className="mt-auto flex flex-col gap-2 pt-1">
            <div className="flex gap-2">
              {next && (
                <Button
                  variant="cta"
                  size="lg"
                  className="flex-1 justify-center"
                  onClick={() => {
                    playHaptic({ id: 'selection' });
                    setRoadTile(next);
                  }}
                >
                  {t('road.next')}
                </Button>
              )}
              <Button
                variant="surface"
                size="lg"
                className={`justify-center normal-case ${next ? '' : 'flex-1'}`}
                onClick={() => setRoadTile(null)}
                Icon={<Route className="size-[18px]" aria-hidden="true" />}
              >
                {t('road.back')}
              </Button>
            </div>
            {hasEditionHistory(answer.year) && (
              <Button
                variant="surface"
                size="lg"
                className="justify-center normal-case"
                onClick={() => {
                  onCloseAll();
                  replay(undefined, answer.year);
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
                  historyPath({
                    kind: 'edition',
                    series: 'esc',
                    year: answer.year,
                    entry: entrySegmentOf(answer.id),
                  }),
                )
              }
              Icon={<BookOpen className="size-[18px]" aria-hidden="true" />}
            >
              {tHistory('waysIn.see')}
            </Button>
            <p className="text-center text-[13px] font-semibold text-white/70">
              <b className="font-extrabold text-white">
                {t('road.stageLine', {
                  stage: stageName,
                  done: own.done,
                  total: stage.ids.length,
                })}
              </b>{' '}
              {after && after.chapter !== null && stage.chapter !== null
                ? state.stages[after.index].open
                  ? t('road.stageOpen', { stage: after.label })
                  : t('road.stageOpensAt', {
                      stage: after.label,
                      need: openAtOf(stage.ids.length),
                    })
                : null}
            </p>
          </div>
        </div>
      }
    />
  );
};

/** The road tab: the map, or the tile being played. */
const RoadView: React.FC<{ onCloseAll: () => void }> = ({ onCloseAll }) => {
  const t = useTranslations('trivia');
  const data = useRoad();
  const tile = useTriviaStore((s) => s.roadTile);

  if (data.status === 'loading') {
    return (
      <p className="p-8 text-center text-[14px] font-semibold text-white/70">
        {t('state.loading')}
      </p>
    );
  }
  if (data.status === 'error') {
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
  }

  return tile ? (
    <RoadPuzzle data={data} tileId={tile} onCloseAll={onCloseAll} />
  ) : (
    <RoadMap data={data} />
  );
};

export default RoadView;
