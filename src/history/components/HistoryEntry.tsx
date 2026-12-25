'use client';
import { ExternalLink, Globe, Play, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
  BallotChannel,
  EditionEntry,
  EditionFile,
  EditionRound,
} from '../editionsData';
import { languageList, sungKey } from '../languages';
import { countryNameIn, countryNameNow } from '../names';
import { historyPath } from '../route';
import { factsOfEntry } from '../stats/facts';
import { storyOfEntry } from '../stories';
import { useHistoryFacts, useHistoryStories } from '../useHistoryData';

import HistoryFacts from './HistoryFacts';
import { FansLine } from './HistoryFans';
import HistoryLink from './HistoryLink';
import { useHistoryReplay } from './useHistoryReplay';
import { useStageLabel } from './useStageLabel';

import { getFlagPath } from '@/helpers/getFlagPath';

interface EntryProps {
  edition: EditionFile;
  entry: EditionEntry;
  onClose: () => void;
}

/** The round whose ballots the entry shows: the final, else its semi-final. */
const ballotRoundOf = (edition: EditionFile, id: string) => {
  const rounds = edition.rounds.filter((round) =>
    round.results.some((r) => r.id === id),
  );

  return (
    rounds.find((round) => round.stage === 'GF') ?? rounds[rounds.length - 1]
  );
};

/**
 * One entry (.scratch/history/spec.md §7): who sang what in which language,
 * how it did in each stage, the ballots it got, its video and a replay.
 */
const EntryDetails: React.FC<
  EntryProps & { headingId: string; sheet?: boolean }
> = ({ edition, entry, onClose, headingId }) => {
  const t = useTranslations('history');
  const locale = useLocale();
  const stageLabel = useStageLabel();
  const { canReplay, replay } = useHistoryReplay();
  const facts = useHistoryFacts();
  const stories = useHistoryStories();
  const stages = edition.rounds.map((round) => round.stage);
  const finalists = useMemo(
    () =>
      new Set(
        edition.rounds
          .find((r) => r.stage === 'GF')
          ?.results.map((r) => r.id) ?? [],
      ),
    [edition],
  );
  const disqualified =
    edition.rounds.find((r) => r.stage === 'GF')?.disqualified ?? [];
  const name = countryNameIn(entry.code, edition.year);
  const now = countryNameNow(entry.code);
  const sung = sungKey(entry);
  const ballotRound = ballotRoundOf(edition, entry.id);

  const stageLines = edition.rounds
    .map((round) => {
      const result = round.results.find((r) => r.id === entry.id);

      if (!result) return null;
      const unpublished = round.results.every((r) => r.points === undefined);
      const parts: string[] = [];

      if (result.place !== undefined) {
        parts.push(
          unpublished
            ? t('entry.won')
            : t('entry.placeOf', {
                place: result.place,
                count: round.results.length,
              }),
        );
      }
      if (result.points !== undefined) {
        parts.push(t('entry.points', { points: result.points }));
      }
      round.channels.forEach((channel) =>
        parts.push(
          `${t(`edition.channels.${channel}`)} ${result[channel] ?? 0}`,
        ),
      );
      if (round.stage !== 'GF') {
        parts.push(
          finalists.has(entry.id) || disqualified.includes(entry.id)
            ? t('entry.qualified')
            : t('entry.notQualified'),
        );
      }

      return {
        stage: round.stage,
        text: [
          parts.length ? `${parts.join(', ')}.` : '',
          t('entry.sang', { running: result.running }),
        ]
          .filter(Boolean)
          .join(' '),
      };
    })
    .filter(Boolean)
    .sort((a, b) => (a?.stage === 'GF' ? -1 : b?.stage === 'GF' ? 1 : 0));

  return (
    <>
      <div className="flex items-start gap-3 px-5 pt-5">
        <img
          src={getFlagPath(entry.code)}
          alt=""
          className="h-10 w-[58px] flex-none rounded-md object-cover"
        />
        <div className="min-w-0 flex-1">
          <h3
            id={headingId}
            className="text-[20px] font-extrabold leading-[1.2] tracking-[-0.02em]"
          >
            <HistoryLink
              to={historyPath({
                kind: 'country',
                code: entry.code,
                ...(edition.series === 'jesc' ? { series: 'jesc' } : {}),
              })}
              className="rounded-md underline decoration-white/20 underline-offset-4 transition-colors hover:decoration-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              {name}
            </HistoryLink>
          </h3>
          {now !== name && (
            <p className="text-[12.5px] font-semibold text-white/55">
              {t('entry.now', { name: now })}
            </p>
          )}
          <p className="mt-1 text-[13.5px] font-bold leading-[1.35]">
            {entry.artist},{' '}
            <span className="font-semibold text-white/70">{entry.song}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('entry.close')}
          title={t('entry.close')}
          className="grid h-[38px] w-[38px] flex-none place-items-center rounded-xl bg-white/[0.06] transition-colors hover:bg-white/[0.11] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="size-[19px]" aria-hidden />
        </button>
      </div>

      <div className="flex flex-col gap-4 px-5 pb-6 pt-3.5">
        {sung && (
          <p className="text-[13px] font-semibold leading-[1.55] text-white/70">
            {t(`entry.sung.${sung}`, {
              languages: languageList(entry.languages, locale),
            })}
          </p>
        )}

        {stageLines.length > 0 && (
          <dl className="flex flex-col gap-1.5">
            {stageLines.map((line) =>
              line ? (
                <div
                  key={line.stage}
                  className="grid grid-cols-[104px_minmax(0,1fr)] gap-2.5 text-[13px] leading-[1.4]"
                >
                  <dt className="font-extrabold">
                    {stageLabel(line.stage, stages)}
                  </dt>
                  <dd className="font-semibold text-white/70">{line.text}</dd>
                </div>
              ) : null,
            )}
            {disqualified.includes(entry.id) && (
              <p className="text-[13px] font-semibold text-white/70">
                {t('edition.dqLineFinal')}
              </p>
            )}
          </dl>
        )}

        <HistoryFacts
          facts={
            facts.status === 'ready'
              ? factsOfEntry(facts.facts, edition.series, entry.id)
              : []
          }
          story={
            stories.status === 'ready'
              ? storyOfEntry(stories.stories, edition.series, entry.id)
              : undefined
          }
          series={edition.series}
          nameOf={(code) => countryNameIn(code, edition.year)}
          limit={2}
          brief
          own={entry.code}
        />

        <FansLine edition={edition} entry={entry} />

        {(entry.video || canReplay(edition.year)) && (
          <div className="flex flex-wrap gap-2">
            {entry.video && (
              <a
                href={`https://www.youtube.com/watch?v=${entry.video}`}
                target="_blank"
                rel="noopener noreferrer"
                className="dp-act inline-flex h-[38px] items-center gap-2 rounded-xl px-3.5 text-[13px] font-extrabold leading-none"
              >
                <ExternalLink
                  className="size-4 text-[var(--accent)]"
                  aria-hidden
                />
                {t('entry.youtube')}
              </a>
            )}
            {edition.series === 'esc' && canReplay(edition.year) && (
              <button
                type="button"
                onClick={() => replay(edition.year)}
                className="dp-act inline-flex h-[38px] items-center gap-2 rounded-xl px-3.5 text-[13px] font-extrabold leading-none"
              >
                <Play className="size-4 text-[var(--accent)]" aria-hidden />
                {t('entry.replayYear')}
              </button>
            )}
          </div>
        )}

        {ballotRound && (
          <ReceivedPoints
            edition={edition}
            entry={entry}
            round={ballotRound}
            stageName={stageLabel(ballotRound.stage, stages)}
          />
        )}
      </div>
    </>
  );
};

const CHANNEL_ORDER: BallotChannel[] = ['total', 'jury', 'televote'];

const chip =
  'inline-flex h-6 items-center gap-[5px] rounded-full bg-white/[0.06] pl-1 pr-2 text-[12px] font-bold';

/** The ballots an entry got in one round, grouped 12, 10, 8 … */
const ReceivedPoints: React.FC<{
  edition: EditionFile;
  entry: EditionEntry;
  round: EditionRound;
  stageName: string;
}> = ({ edition, entry, round, stageName }) => {
  const t = useTranslations('history');
  const channels = CHANNEL_ORDER.filter((c) => round.ballots[c]);
  const [channel, setChannel] = useState<BallotChannel | undefined>(
    channels[0],
  );
  const active = channel && round.ballots[channel] ? channel : channels[0];

  const groups = useMemo(() => {
    const byPoints = new Map<number, string[]>();

    Object.entries((active && round.ballots[active]) ?? {}).forEach(
      ([voter, ballot]) => {
        const points = ballot[entry.code];

        if (points)
          byPoints.set(points, [...(byPoints.get(points) ?? []), voter]);
      },
    );

    return [...byPoints.entries()]
      .sort(([a], [b]) => b - a)
      .map(([points, voters]) => ({
        points,
        voters: voters.sort((a, b) =>
          countryNameIn(a, edition.year).localeCompare(
            countryNameIn(b, edition.year),
          ),
        ),
      }));
  }, [active, round, entry.code, edition.year]);

  return (
    <section aria-label={t('entry.received')}>
      <h4 className="text-[15px] font-extrabold tracking-[-0.01em]">
        {t('entry.received')}{' '}
        <span className="text-[13px] font-semibold text-white/55">
          {stageName}
        </span>
      </h4>
      {channels.length > 1 && (
        <div
          role="tablist"
          aria-label={t('entry.received')}
          className="dp-sim-seg mt-2.5 inline-flex gap-0.5 rounded-xl p-[3px]"
        >
          {channels.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={c === active}
              onClick={() => setChannel(c)}
              className={`${
                c === active ? 'is-on' : 'text-white/70 hover:text-white'
              } h-[32px] whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
            >
              {t(`edition.channels.${c === 'total' ? 'jury' : c}`)}
            </button>
          ))}
        </div>
      )}
      {!channels.length ? (
        <p className="mt-2 text-[12.5px] font-semibold text-white/55">
          {t('entry.noBallots')}
        </p>
      ) : !groups.length ? (
        <p className="mt-2 text-[12.5px] font-semibold text-white/55">
          {t('entry.nulPoints')}
        </p>
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {groups.map(({ points, voters }) => (
            <li
              key={points}
              className="grid grid-cols-[34px_minmax(0,1fr)] items-start gap-2.5"
            >
              <span
                className={`dp-scoreboard-font grid size-[30px] place-items-center rounded-full text-[13px] font-extrabold tabular-nums ${
                  points === 12
                    ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
                    : 'bg-countryItem-juryPointsBg text-countryItem-juryPointsText'
                }`}
                aria-label={t('entry.points', { points })}
              >
                {points}
              </span>
              <span className="flex flex-wrap gap-[5px] pt-[3px]">
                {voters.map((voter) =>
                  voter === 'WW' ? (
                    <span key={voter} className={chip}>
                      <Globe className="size-3.5" aria-hidden />
                      {countryNameIn(voter, edition.year)}
                    </span>
                  ) : (
                    // The two countries' votes over the years.
                    <HistoryLink
                      key={voter}
                      to={historyPath({
                        kind: 'pair',
                        a: entry.code,
                        b: voter,
                      })}
                      title={t('pair.title', {
                        a: countryNameNow(entry.code),
                        b: countryNameNow(voter),
                      })}
                      className={`${chip} transition-colors hover:bg-white/[0.11] hover:shadow-[inset_0_0_0_1px_var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
                    >
                      <img
                        src={getFlagPath(voter)}
                        alt=""
                        className="h-3 w-[18px] flex-none rounded-[2px] object-cover"
                      />
                      {countryNameIn(voter, edition.year)}
                    </HistoryLink>
                  ),
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

/** Wide screens: the entry beside the results, rows still clickable. */
export const EntryPanel: React.FC<EntryProps> = (props) => {
  const headingId = `history-entry-${props.entry.id}`;

  return (
    <aside
      aria-labelledby={headingId}
      className="narrow-scrollbar sticky top-4 max-h-[calc(100dvh-var(--safe-top,0px)-var(--offline-strip-h,0px)-96px)] self-start overflow-y-auto overscroll-contain rounded-[14px] border border-white/10 bg-[var(--p-900)]"
    >
      <EntryDetails {...props} headingId={headingId} />
    </aside>
  );
};

/** How far the sheet is dragged down before letting go closes it. */
const CLOSE_DRAG_PX = 90;

/** Phones: the entry as a full-height sheet over the edition. */
export const EntrySheet: React.FC<EntryProps> = (props) => {
  const t = useTranslations('history');
  const headingId = `history-entry-sheet-${props.entry.id}`;
  const sheetRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ start: number; y: number } | null>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    sheetRef.current?.focus({ preventScroll: true });
  }, [props.entry.id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') props.onClose();
    };

    window.addEventListener('keydown', onKey);

    return () => window.removeEventListener('keydown', onKey);
  }, [props]);

  const onPointerDown = (event: React.PointerEvent) => {
    // Only from the top of the sheet, so the list still scrolls.
    if ((sheetRef.current?.scrollTop ?? 0) > 0) return;
    drag.current = { start: event.clientY, y: 0 };
  };
  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag.current) return;
    drag.current.y = Math.max(0, event.clientY - drag.current.start);
    setOffset(drag.current.y);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const { y } = drag.current;

    drag.current = null;
    setOffset(0);
    if (y > CLOSE_DRAG_PX) props.onClose();
  };

  return (
    <div className="fixed inset-0 z-10" role="presentation">
      <button
        type="button"
        aria-label={t('entry.close')}
        tabIndex={-1}
        className="absolute inset-0 cursor-default bg-black/50"
        onClick={props.onClose}
      />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={offset ? { transform: `translateY(${offset}px)` } : undefined}
        className="absolute inset-x-0 bottom-0 top-[calc(var(--safe-top,0px)+var(--offline-strip-h,0px)+52px)] overflow-y-auto overscroll-contain rounded-t-[22px] bg-[var(--p-900)] pb-[var(--safe-bottom,0px)] shadow-[0_-6px_24px_rgb(0_0_0/35%)] outline-none"
      >
        <div
          className="mx-auto mt-2 h-[5px] w-10 rounded-full bg-white/[0.16]"
          aria-hidden
        />
        <EntryDetails {...props} headingId={headingId} sheet />
      </div>
    </div>
  );
};
