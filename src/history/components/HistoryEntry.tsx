'use client';
import { ExternalLink, Globe, Play, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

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

import { EntryPanelFrame, EntrySheetFrame } from './EntryFrames';
import HistoryFacts from './HistoryFacts';
import { FansLine } from './HistoryFans';
import HistoryLink from './HistoryLink';
import PointsByVoter, { VOTER_CHIP, VOTER_CHIP_LINK } from './PointsByVoter';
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

  const chipOf = (voter: string) => {
    const name = countryNameIn(voter, edition.year);

    if (voter === 'WW') {
      return (
        <span className={VOTER_CHIP}>
          <Globe className="size-3.5" aria-hidden />
          {name}
        </span>
      );
    }

    return (
      // The two countries' votes over the years.
      <HistoryLink
        to={historyPath({ kind: 'pair', a: entry.code, b: voter })}
        title={t('pair.title', {
          a: countryNameNow(entry.code),
          b: countryNameNow(voter),
        })}
        className={`${VOTER_CHIP} ${VOTER_CHIP_LINK}`}
      >
        <img
          src={getFlagPath(voter)}
          alt=""
          className="h-3 w-[18px] flex-none rounded-[2px] object-cover"
        />
        {name}
      </HistoryLink>
    );
  };

  return (
    <PointsByVoter
      stageName={stageName}
      channels={channels.map((c) => ({
        value: c,
        label: t(`edition.channels.${c === 'total' ? 'jury' : c}`),
      }))}
      channel={active}
      onChannel={(c) => setChannel(c as BallotChannel)}
      groups={groups}
      chipOf={chipOf}
      empty={t('entry.noBallots')}
    />
  );
};

/** Wide screens: the entry beside the results, rows still clickable. */
export const EntryPanel: React.FC<EntryProps> = (props) => {
  const headingId = `history-entry-${props.entry.id}`;

  return (
    <EntryPanelFrame headingId={headingId}>
      <EntryDetails {...props} headingId={headingId} />
    </EntryPanelFrame>
  );
};

/** Phones: the entry as a full-height sheet over the edition. */
export const EntrySheet: React.FC<EntryProps> = (props) => {
  const headingId = `history-entry-sheet-${props.entry.id}`;

  return (
    <EntrySheetFrame
      headingId={headingId}
      openKey={props.entry.id}
      onClose={props.onClose}
    >
      <EntryDetails {...props} headingId={headingId} sheet />
    </EntrySheetFrame>
  );
};
