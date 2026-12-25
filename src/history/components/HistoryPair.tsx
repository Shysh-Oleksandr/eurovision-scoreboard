'use client';
import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import { EditionsIndex, EditionStage } from '../editionsData';
import { countryNameNow } from '../names';
import { historyPath } from '../route';
import {
  COUNTED_FROM,
  PairDirection,
  pairDirection,
  pairMeetings,
  VoteChannel,
} from '../stats/relationships';
import type { GivenPoints } from '../stats/votesView';
import { useEditionsVotes } from '../useHistoryData';

import HistoryLink from './HistoryLink';
import { usePageImage } from './historyShare';
import { useStageLabel } from './useStageLabel';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { buildPairDesign } from '@/graphics/templates/history';
import { getFlagPath } from '@/helpers/getFlagPath';
import { languageTag } from '@/i18n/catalog';
import type { ShareImageAspectRatio } from '@/state/generalStore';

/**
 * Two countries' votes (.scratch/history/spec-v2.md §5.3, mock state 3): a
 * sentence per direction, then every meeting as two bars growing out from
 * the year, 12s in the douze colour. From 2016 Combined splits each side
 * into jury (nearest the year) and televote.
 */

const CHANNELS: VoteChannel[] = ['combined', 'jury', 'televote'];
/** A bar's length: 24 points (12 + 12) nearly fills its half. */
const SCALE = 26;
/** The share image: how many meetings, and a half's points for one channel. */
const IMAGE_MEETINGS = 10;
const CHANNEL_SCALE = 13;

/** Two countries' share image, in the page's open channel. */
const usePairImage = (
  a: string,
  b: string,
  meetings: ReturnType<typeof pairMeetings>,
  shown: ReturnType<typeof pairMeetings>,
  channel: VoteChannel,
  index: EditionsIndex,
) => {
  const t = useTranslations('history');
  const locale = languageTag(useLocale());
  const stageLabel = useStageLabel();

  return useMemo(() => {
    if (!shown.length) return null;

    const decimal = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const recent = shown.slice(0, IMAGE_MEETINGS);
    const points = (given: GivenPoints | null) => {
      if (!given) return null;
      if (channel !== 'combined') {
        const own = given[channel];

        return own === undefined ? null : [own];
      }

      return given.jury !== undefined || given.televote !== undefined
        ? [given.jury ?? 0, given.televote ?? 0]
        : [given.total];
    };
    const side = (from: string, to: string, direction: 'aToB' | 'bToA') => {
      const stats = pairDirection(meetings, direction, channel);

      return {
        from,
        to,
        title: t('share.gives', {
          from: countryNameNow(from),
          to: countryNameNow(to),
        }),
        ...(stats.meetings
          ? {
              average: decimal.format(stats.average),
              line: t(`share.perMeeting.${channel}`, {
                twelves: stats.twelves,
                year: String(stats.first ?? COUNTED_FROM[channel]),
              }),
            }
          : {}),
      };
    };
    const rows = recent.map((m) => ({
      year: m.year,
      stage: stageLabel(
        m.stage,
        index.editions.find((e) => e.series === 'esc' && e.year === m.year)
          ?.stages ?? ['GF'],
      ),
      left: points(m.aToB),
      right: points(m.bToA),
    }));
    const split = rows.some(
      (r) => (r.left?.length ?? 0) > 1 || (r.right?.length ?? 0) > 1,
    );
    const name = t('pair.title', {
      a: countryNameNow(a),
      b: countryNameNow(b),
    });
    const input = {
      name,
      left: side(a, b, 'aToB'),
      right: side(b, a, 'bToA'),
      caption: t(split ? 'share.lastMeetingsSplit' : 'share.lastMeetings', {
        count: rows.length,
      }),
      rows,
      scale: split ? SCALE : CHANNEL_SCALE,
    };

    return {
      name,
      design: (aspectRatio: ShareImageAspectRatio) =>
        buildPairDesign(aspectRatio, input),
    };
  }, [a, b, meetings, shown, channel, index, t, locale, stageLabel]);
};

const HistoryPair: React.FC<{
  a: string;
  b: string;
  index: EditionsIndex;
}> = ({ a, b, index }) => {
  const t = useTranslations('history');
  const votesState = useEditionsVotes();
  const [channel, setChannel] = useState<VoteChannel>('combined');
  const meetings = useMemo(
    () =>
      votesState.status === 'ready' ? pairMeetings(votesState.votes, a, b) : [],
    [votesState, a, b],
  );
  const nameA = countryNameNow(a);
  const nameB = countryNameNow(b);
  const shown = useMemo(
    () =>
      meetings.filter(
        (m) =>
          m.year >= (channel === 'combined' ? 0 : COUNTED_FROM[channel]) &&
          (channel === 'combined' ||
            m.aToB?.[channel] !== undefined ||
            m.bToA?.[channel] !== undefined),
      ),
    [meetings, channel],
  );

  usePageImage(usePairImage(a, b, meetings, shown, channel, index));

  const split =
    channel === 'combined' &&
    shown.some((m) => m.aToB?.jury !== undefined || m.bToA?.jury !== undefined);
  const first = meetings.length
    ? Math.min(...meetings.map((m) => m.year))
    : null;

  return (
    <article>
      <header className="flex flex-col gap-3 2cols:flex-row 2cols:items-center 2cols:gap-[18px]">
        <span className="flex flex-none">
          {[a, b].map((code, i) => (
            <HistoryLink
              key={code}
              to={historyPath({ kind: 'country', code })}
              aria-label={countryNameNow(code)}
              className={`rounded-[7px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                i ? '-ml-2.5 shadow-[0_0_0_3px_var(--p-900)]' : ''
              }`}
            >
              <img
                src={getFlagPath(code)}
                alt=""
                className="h-[31px] w-[46px] rounded-[5px] object-cover 2cols:h-11 2cols:w-[66px] 2cols:rounded-[7px]"
              />
            </HistoryLink>
          ))}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[22px] font-extrabold leading-[1.1] tracking-[-0.03em] 2cols:text-[30px]">
            {t('pair.title', { a: nameA, b: nameB })}
          </h2>
          {first !== null && (
            <p className="mt-1.5 text-[12.5px] font-semibold text-white/70 2cols:text-[13.5px]">
              {t('pair.summary', { count: meetings.length, year: first })}
            </p>
          )}
        </div>
        <div
          role="tablist"
          aria-label={t('country.votes.channels')}
          className="dp-sim-seg inline-flex flex-none gap-0.5 self-start rounded-xl p-[3px] 2cols:self-center"
        >
          {CHANNELS.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={c === channel}
              onClick={() => setChannel(c)}
              className={`${
                c === channel ? 'is-on' : 'text-white/70 hover:text-white'
              } h-[32px] whitespace-nowrap rounded-[9px] px-3 text-[13px] font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
            >
              {t(`country.votes.${c}`)}
            </button>
          ))}
        </div>
      </header>

      {votesState.status === 'failed' ? (
        <p className="py-8 text-[14px] font-semibold text-white/70">
          {t('loadFailed')}
        </p>
      ) : votesState.status === 'loading' ? (
        <p className="py-8 text-[14px] font-semibold text-white/55">
          {t('country.votes.loading')}
        </p>
      ) : !meetings.length ? (
        <p className="py-8 text-[14px] font-semibold text-white/70">
          {t('pair.never', { a: nameA, b: nameB })}
        </p>
      ) : (
        <>
          <div className="mt-5 grid gap-2 md:grid-cols-2 md:gap-3">
            <Direction
              from={a}
              to={b}
              stats={pairDirection(meetings, 'aToB', channel)}
              channel={channel}
            />
            <Direction
              from={b}
              to={a}
              stats={pairDirection(meetings, 'bToA', channel)}
              channel={channel}
            />
          </div>
          <Meetings
            a={a}
            b={b}
            meetings={shown}
            channel={channel}
            split={split}
            index={index}
          />
        </>
      )}
    </article>
  );
};

const Direction: React.FC<{
  from: string;
  to: string;
  stats: PairDirection;
  channel: VoteChannel;
}> = ({ from, to, stats, channel }) => {
  const t = useTranslations('history');
  const locale = languageTag(useLocale());
  const average = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(stats.average);

  return (
    <div className="flex items-start gap-3 rounded-[14px] border border-white/10 bg-white/[0.06] px-3.5 py-3 2cols:px-4 2cols:py-3.5">
      <span className="flex flex-none items-center gap-1.5 pt-0.5">
        <img
          src={getFlagPath(from)}
          alt=""
          className="h-[17px] w-[26px] rounded-[3px] object-cover"
        />
        <ArrowRight className="size-3.5 text-white/55" aria-hidden />
        <img
          src={getFlagPath(to)}
          alt=""
          className="h-[17px] w-[26px] rounded-[3px] object-cover"
        />
      </span>
      <div className="min-w-0">
        <b className="block text-[14px] font-extrabold 2cols:text-[14.5px]">
          {t('pair.direction', {
            from: countryNameNow(from),
            to: countryNameNow(to),
          })}
        </b>
        <p className="mt-0.5 text-[13px] font-semibold leading-[1.45] text-white/70">
          {stats.meetings
            ? t('pair.directionLine', {
                average,
                twelves: stats.twelves,
                meetings: stats.meetings,
              })
            : t('pair.directionNone')}{' '}
          {stats.meetings > 0 &&
            (channel === 'combined'
              ? t('pair.firstIn', { year: stats.first ?? 0 })
              : t('pair.since2016'))}
        </p>
      </div>
    </div>
  );
};

const Meetings: React.FC<{
  a: string;
  b: string;
  meetings: ReturnType<typeof pairMeetings>;
  channel: VoteChannel;
  split: boolean;
  index: EditionsIndex;
}> = ({ a, b, meetings, channel, split, index }) => {
  const t = useTranslations('history');
  const tShort = useTranslations('history.pair.short');
  const stageLabel = useStageLabel();
  const look = useBoardRowLook();
  const radius = look.rounded ? 'rounded-[5px]' : 'rounded-[2px]';
  const stagesOf = (year: number) =>
    index.editions.find((e) => e.series === 'esc' && e.year === year)
      ?.stages ?? ['GF'];
  const shortLabel = (stage: EditionStage, year: number) => {
    if (stage === 'GF') return tShort('final');
    if (!stagesOf(year).includes('SF2')) return tShort('semi');

    return tShort(stage === 'SF1' ? 'semi1' : 'semi2');
  };

  const segment = (points: number, key: string, label: string) =>
    points === 0 ? (
      <i
        key={key}
        title={label}
        className={`${radius} grid h-full w-5 flex-none place-items-center text-[11px] font-extrabold not-italic text-white/55 shadow-[inset_0_0_0_1px_rgb(255_255_255/16%)]`}
      >
        0
      </i>
    ) : (
      <i
        key={key}
        title={label}
        style={{ width: `${(points / SCALE) * 100}%` }}
        className={`${radius} dp-scoreboard-font flex h-full min-w-5 items-center px-1 text-[11px] font-extrabold not-italic tabular-nums 2cols:px-1.5 2cols:text-[11.5px] ${
          points === 12
            ? 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText'
            : 'bg-p-700 text-white'
        }`}
      >
        {points}
      </i>
    );

  const bars = (given: GivenPoints | null, side: 'left' | 'right') => {
    const align = side === 'left' ? 'justify-end' : 'justify-start';

    if (!given || (channel !== 'combined' && given[channel] === undefined)) {
      return (
        <span
          className={`flex ${align} text-[12px] font-semibold text-white/40`}
        >
          –
        </span>
      );
    }

    const parts =
      channel !== 'combined'
        ? [segment(given[channel] ?? 0, channel, t(`country.votes.${channel}`))]
        : given.jury !== undefined || given.televote !== undefined
        ? [
            segment(given.jury ?? 0, 'jury', t('country.votes.jury')),
            segment(
              given.televote ?? 0,
              'televote',
              t('country.votes.televote'),
            ),
          ]
        : [segment(given.total, 'total', t('country.votes.combined'))];

    if (side === 'left') parts.reverse();

    return (
      <span
        className={`flex h-[22px] gap-0.5 ${align} ${
          side === 'left' ? '[&>i]:justify-start' : '[&>i]:justify-end'
        }`}
      >
        {parts}
      </span>
    );
  };

  const grid =
    'grid grid-cols-[minmax(0,1fr)_66px_minmax(0,1fr)] items-center gap-1.5 2cols:grid-cols-[minmax(0,1fr)_128px_minmax(0,1fr)] 2cols:gap-2.5';

  return (
    <section className="mt-5" aria-label={t('pair.meetings')}>
      {split && (
        <p className="mb-3 text-[12px] font-semibold leading-[1.5] text-white/55">
          {t('pair.splitNote')}
        </p>
      )}
      <div
        className={`${grid} border-b border-white/10 pb-2 text-[12px] font-bold text-white/55`}
        aria-hidden
      >
        <span className="truncate text-right">
          {t('pair.gave', { country: countryNameNow(a) })}
        </span>
        <span />
        <span className="truncate">
          {t('pair.gave', { country: countryNameNow(b) })}
        </span>
      </div>
      <ol>
        {meetings.map((m) => (
          <li
            key={`${m.year}-${m.stage}`}
            className={`${grid} h-8 border-b border-white/10 2cols:h-[34px] ${
              m.year < 1975 ? 'opacity-60' : ''
            }`}
          >
            {bars(m.aToB, 'left')}
            <HistoryLink
              to={historyPath({ kind: 'edition', series: 'esc', year: m.year })}
              stage={m.stage}
              className="rounded-md text-center leading-[1.1] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span className="block text-[12.5px] font-extrabold tabular-nums 2cols:text-[13.5px]">
                {m.year}
              </span>
              <span className="block text-[11px] font-semibold text-white/55">
                <span className="2cols:hidden">
                  {shortLabel(m.stage, m.year)}
                </span>
                <span className="hidden 2cols:inline">
                  {stageLabel(m.stage, stagesOf(m.year))}
                </span>
              </span>
            </HistoryLink>
            {bars(m.bToA, 'right')}
          </li>
        ))}
      </ol>
      {meetings.some((m) => m.year < 1975) && (
        <p className="mt-3 text-[12px] font-semibold text-white/55">
          {t('pair.before1975')}
        </p>
      )}
    </section>
  );
};

export default HistoryPair;
