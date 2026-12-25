import { ChevronDown, Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import StatsFlag, { useFlagSettings } from '../StatsFlag';

import { getShortCodes } from '@/data/countries/shortCodes';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useChosenShortCodes } from '@/hooks/useChosenShortCodes';
import { BaseCountry, EventStage } from '@/models';
import { isJurorCode } from '@/state/jurors';
import type {
  VoterVotingData,
  VotingDataCell,
  VotingDataChannel,
  VotingDataRow,
} from '@/state/scoreboard/votingData';

export type VotingDataShow = 'jury' | 'televote';

type Country = Pick<BaseCountry, 'code' | 'name' | 'flag'>;

interface VotingDataViewProps {
  stage: EventStage;
  /** The voter's table (`buildVoterVotingData`), null without a voter. */
  data: VoterVotingData | null;
  voter: Country | undefined;
  /** Names and flags of the stage's entries. */
  countries: ReadonlyMap<string, Country>;
  realShow: boolean;
  /** Below 720px with the jurors shown: the channel the switch picks. */
  show: VotingDataShow;
  onPrevious: () => void;
  onNext: () => void;
}

const LETTERS = 'ABCDEFGHIJ';
/** The strongest shade (a 1st, a 12) is white at this %. */
const MAX_SHADE = 26;
/** Below this width the switch picks one channel (as Split, 12 points). */
const NARROW = 720;

type SortKey = 'run' | VotingDataChannel;

/** A column of the table: a juror, or a channel's rank or points. */
type Column =
  | { id: string; kind: 'juror'; index: number }
  | { id: string; kind: 'rank' | 'points'; channel: VotingDataChannel };

interface Group {
  id: string;
  label: string;
  swatch?: 'jury' | 'tele';
  columns: Column[];
}

const shadeOf = (share: number) =>
  Math.round(MAX_SHADE * Math.max(0, share) ** 1.3 * 10) / 10;

/** Widths of the fixed layout: country column, gaps, cells. */
const sizes = (narrow: boolean, compact: boolean) => ({
  rowhead: compact ? 84 : narrow ? 190 : 236,
  gap: compact ? 8 : narrow ? 16 : 28,
  minCell: compact ? 26 : 40,
  maxCell: compact ? 72 : 88,
});

/**
 * The Voting data tab (docs/voting-data.md): one voting country's table,
 * every song it could vote for in running order, each juror's place, the
 * jury's and the televote's rank and points. Pointing at (or tapping) a
 * cell lights its row and column and says it in the line above.
 */
const VotingDataView = ({
  stage,
  data,
  voter,
  countries,
  realShow,
  show,
  onPrevious,
  onNext,
}: VotingDataViewProps) => {
  const t = useTranslations('simulation.finalStats');
  const tv = useTranslations('simulation.finalStats.votingData');
  const flagSettings = useFlagSettings();
  const chosenShortCodes = useChosenShortCodes();

  const rootRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1024);

  useEffect(() => {
    const root = rootRef.current;

    if (!root) return undefined;
    // A hidden tab measures 0: keep the last width.
    const measure = (next: number) => {
      if (next > 0) setWidth(next);
    };

    measure(root.getBoundingClientRect().width);
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) =>
      measure(entry.contentRect.width),
    );

    observer.observe(root);

    return () => observer.disconnect();
  }, []);

  const narrow = width < NARROW;
  const compact = width < 560;

  const [sort, setSort] = useState<SortKey>('run');
  const [focus, setFocus] = useState<{ code: string; col: string } | null>(
    null,
  );

  // Another voter, stage or size: nothing stays pointed at.
  useEffect(() => setFocus(null), [data]);

  const codes = useMemo(
    () => getShortCodes(Array.from(countries.values()), chosenShortCodes),
    [countries, chosenShortCodes],
  );

  const ok = (channel: VotingDataChannel) => data?.channels[channel] === 'ok';

  const groups = useMemo<Group[]>(() => {
    if (!data) return [];
    const out: Group[] = [];
    const jurors = data.jurySize > 0 && ok('jury');
    const split = data.layout === 'split' || data.layout === 'halves';
    // Narrow with jurors: the switch shows one channel.
    const onlyOne = narrow && split && jurors && ok('televote');
    const showJury = !onlyOne || show === 'jury';
    const showTele = !onlyOne || show === 'televote';

    if (jurors && showJury) {
      out.push({
        id: 'jurors',
        label: tv('jurorsGroup'),
        columns: Array.from({ length: data.jurySize }, (_, index) => ({
          id: `j${index}`,
          kind: 'juror' as const,
          index,
        })),
      });
    }

    if (data.layout === 'halves') {
      const ranks: Column[] = [];

      if (ok('jury') && showJury)
        ranks.push({ id: 'jr', kind: 'rank', channel: 'jury' });
      if (ok('televote') && showTele)
        ranks.push({ id: 'tr', kind: 'rank', channel: 'televote' });
      if (ranks.length) {
        out.push({ id: 'ranks', label: tv('ranks'), columns: ranks });
      }
      if (ok('combined')) {
        out.push({
          id: 'ballot',
          label: tv('ballot'),
          columns: [{ id: 'cp', kind: 'points', channel: 'combined' }],
        });
      }

      return out;
    }

    const channelGroup = (
      channel: VotingDataChannel,
      label: string,
      swatch?: Group['swatch'],
    ) =>
      out.push({
        id: channel,
        label,
        swatch,
        columns: [
          { id: `${channel}-r`, kind: 'rank', channel },
          { id: `${channel}-p`, kind: 'points', channel },
        ],
      });

    if (ok('jury') && showJury)
      channelGroup(
        'jury',
        t('jury'),
        data.layout === 'split' ? 'jury' : undefined,
      );
    if (ok('televote') && showTele)
      channelGroup(
        'televote',
        t('televote'),
        data.layout === 'split' ? 'tele' : undefined,
      );
    if (ok('combined')) channelGroup('combined', t('combined'));

    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, narrow, show, t, tv]);

  const rows = useMemo(() => {
    if (!data) return [];
    const position = new Map(data.rows.map((row, index) => [row.code, index]));
    const rankOf = (row: VotingDataRow) =>
      sort === 'run' ? null : row[sort]?.rank ?? null;

    return [...data.rows].sort((a, b) => {
      const ra = rankOf(a);
      const rb = rankOf(b);

      if (ra !== rb) {
        if (ra === null) return 1;
        if (rb === null) return -1;

        return ra - rb;
      }

      return (position.get(a.code) ?? 0) - (position.get(b.code) ?? 0);
    });
  }, [data, sort]);

  // Each channel's highest points (a 12) and how many songs got points.
  const tops = useMemo(() => {
    const top: Partial<Record<VotingDataChannel, number>> = {};
    const scored: Partial<Record<VotingDataChannel, number>> = {};

    (['jury', 'televote', 'combined'] as const).forEach((channel) => {
      const points = (data?.rows ?? []).map((row) => row[channel]?.points ?? 0);

      top[channel] = Math.max(0, ...points);
      scored[channel] = points.filter((value) => value > 0).length;
    });

    return { top, scored };
  }, [data]);

  const run = useMemo(
    () =>
      new Map((data?.rows ?? []).map((row, index) => [row.code, index + 1])),
    [data],
  );

  const voterName = voter?.name ?? '';

  // ---- The line above the table: what's pointed at, else why something
  // is missing, else how to read it.
  const note = (() => {
    if (!data) return null;
    if (realShow) {
      return data.layout === 'televote' || data.layout === 'combined'
        ? tv('realOnlyRankings')
        : tv('realOnly');
    }

    const states = Object.entries(data.channels) as [
      VotingDataChannel,
      string,
    ][];
    const noRankings = states.find(([, state]) => state === 'noRankings');

    if (noRankings) {
      return tv(
        noRankings[0] === 'jury'
          ? 'noRankingsJury'
          : noRankings[0] === 'televote'
          ? 'noRankingsTelevote'
          : 'noRankingsCombined',
      );
    }
    if (data.layout === 'split' || data.layout === 'halves') {
      if (data.channels.jury === 'notVoting' && ok('televote'))
        return tv('televoteOnly', { country: voterName });
      // A juror always votes with the jury alone: nothing to point out.
      if (
        data.channels.televote === 'notVoting' &&
        ok('jury') &&
        !isJurorCode(data.voterCode)
      )
        return tv('juryOnly', { country: voterName });
    }
    if (states.some(([, state]) => state === 'noBallot'))
      return tv('noBallot', { country: voterName });

    return null;
  })();

  const hint = (() => {
    if (!data) return null;
    if (data.layout === 'halves')
      return tv(
        stage.combineBy === 'points' ? 'hintPointsAdded' : 'hintRanksAdded',
      );
    if (data.layout === 'combined') return tv('hintCombined');
    if (data.jurySize > 0 && ok('jury') && !(narrow && show === 'televote'))
      return tv('hintJurors');

    return ok('jury') && !(narrow && show === 'televote')
      ? tv('hintJury')
      : tv('hintTelevote');
  })();

  const columnByID = new Map(
    groups.flatMap((group) => group.columns).map((col) => [col.id, col]),
  );

  const channelName = (channel: VotingDataChannel) =>
    channel === 'jury'
      ? t('jury')
      : channel === 'televote'
      ? t('televote')
      : t('combined');

  /** "Jury: 2nd, 10 points." (with the country's name when asked). */
  const placeSentence = (
    channel: VotingDataChannel,
    cell: VotingDataCell | undefined,
    country?: string,
  ) =>
    cell && cell.rank !== null
      ? tv(country ? 'channelPut' : 'channelPlace', {
          channel: channelName(channel),
          country: country ?? '',
          place: cell.rank,
          points: toFixedIfDecimalFloat(cell.points),
        })
      : null;

  const readout = (() => {
    if (!focus || !data) return null;
    const row = data.rows.find((item) => item.code === focus.code);
    const col = columnByID.get(focus.col);
    const name = countries.get(focus.code)?.name ?? focus.code;

    if (!row || !col) return null;
    if (col.kind === 'juror') {
      return [
        tv('jurorPut', {
          juror: LETTERS[col.index],
          country: name,
          place: row.jurors?.[col.index] ?? 0,
        }),
        placeSentence('jury', row.jury),
      ]
        .filter(Boolean)
        .join(' ');
    }

    return placeSentence(col.channel, row[col.channel], name);
  })();

  const jurorsShown = groups.some((group) => group.id === 'jurors');
  const ramp =
    jurorsShown && (tops.scored.jury ?? 0) > 1 ? tops.scored.jury ?? 0 : 0;

  const pick = (event: React.SyntheticEvent) => {
    const cell = (event.target as Element).closest('td[data-col]');
    const row = cell?.closest('tr[data-code]') as HTMLElement | null;

    if (!cell || !row) {
      setFocus(null);

      return;
    }
    setFocus({
      code: row.dataset.code ?? '',
      col: (cell as HTMLElement).dataset.col ?? '',
    });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onPrevious();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      onNext();
    }
  };

  const size = sizes(narrow, compact);
  // Phones with jurors: ranks and points keep a readable width, the jurors
  // share the rest.
  const fixedWidth = (col: Column) =>
    compact && jurorsShown && col.kind !== 'juror'
      ? col.kind === 'rank'
        ? 42
        : 48
      : undefined;
  const columns = groups.flatMap((group) => group.columns);
  const fixedCells = columns.reduce(
    (sum, col) => sum + (fixedWidth(col) ?? 0),
    0,
  );
  const cellCount = columns.filter((col) => !fixedWidth(col)).length;
  const fixed = size.rowhead + groups.length * size.gap + fixedCells;
  const tableStyle: React.CSSProperties = {
    minWidth: fixed + cellCount * size.minCell,
    maxWidth: fixed + cellCount * size.maxCell,
  };

  const sortButton = (key: SortKey, label: string) => (
    <button
      type="button"
      className={`dp-vd-sort${sort === key ? ' is-on' : ''}`}
      onClick={() => setSort(key)}
      title={tv('sortBy', { column: label })}
    >
      {label}
      {sort === key && <ChevronDown aria-hidden="true" className="size-3.5" />}
    </button>
  );

  const ariaSort = (key: SortKey) =>
    sort === key ? ('ascending' as const) : undefined;

  const cell = (row: VotingDataRow, col: Column) => {
    const lit = focus?.col === col.id ? ' is-hl' : '';

    if (col.kind === 'juror') {
      const place = row.jurors?.[col.index] ?? 0;
      const scored = tops.scored.jury ?? 0;
      const inZone = place > 0 && place <= scored;

      return (
        <td
          key={col.id}
          data-col={col.id}
          className={`dp-vd-juror${inZone ? ' is-in' : ''}${
            place === 1 ? ' is-top' : ''
          }${lit}`}
          style={
            inZone
              ? ({
                  '--shade': shadeOf((scored + 1 - place) / scored),
                } as React.CSSProperties)
              : undefined
          }
        >
          {place || ''}
        </td>
      );
    }

    const value = row[col.channel];

    if (col.kind === 'rank') {
      return (
        <td
          key={col.id}
          data-col={col.id}
          className={`dp-vd-rank${
            value?.rank === null || value === undefined
              ? ' is-none'
              : value.points > 0
              ? ''
              : ' is-out'
          }${lit}`}
        >
          {value?.rank ?? '–'}
        </td>
      );
    }

    const points = value?.points ?? 0;
    const top = tops.top[col.channel] ?? 0;

    return (
      <td
        key={col.id}
        data-col={col.id}
        className={`dp-vd-points${
          points > 0 && points === top ? ' is-top' : ''
        }${lit}`}
        style={
          points > 0 && top > 0
            ? ({ '--shade': shadeOf(points / top) } as React.CSSProperties)
            : undefined
        }
      >
        {points > 0 ? toFixedIfDecimalFloat(points) : ''}
      </td>
    );
  };

  const header = (col: Column) => {
    const lit = focus?.col === col.id ? ' is-hl' : '';

    if (col.kind === 'juror') {
      return (
        <th key={col.id} scope="col" className={lit.trim() || undefined}>
          <span aria-hidden="true">{LETTERS[col.index]}</span>
          <span className="sr-only">
            {tv('juror', { letter: LETTERS[col.index] })}
          </span>
        </th>
      );
    }
    if (col.kind === 'rank') {
      const label =
        data?.layout === 'halves'
          ? col.channel === 'jury'
            ? t('jury')
            : t('televote')
          : tv('rank');

      return (
        <th
          key={col.id}
          scope="col"
          aria-sort={ariaSort(col.channel)}
          className={lit.trim() || undefined}
        >
          {sortButton(col.channel, label)}
        </th>
      );
    }

    return (
      <th key={col.id} scope="col" className={lit.trim() || undefined}>
        {tv('points')}
      </th>
    );
  };

  return (
    <div ref={rootRef} className="flex flex-col h-full min-h-0">
      <div className="flex items-center gap-3 px-3 2cols:px-4 pb-2 min-h-[40px] 2cols:min-h-[30px]">
        <p
          className="m-0 min-w-0 flex-1 text-[12.5px] 2cols:text-[13px] font-semibold leading-[1.35] text-white/75 line-clamp-2"
          aria-live="polite"
        >
          {readout ??
            (note ? (
              <span className="dp-vd-note">
                <Info aria-hidden="true" className="size-4" />
                <span>{note}</span>
              </span>
            ) : (
              hint
            ))}
        </p>
        {ramp > 0 && (
          <span
            aria-hidden="true"
            className="flex flex-none items-center gap-1.5 text-[12px] font-bold text-white/55 tabular-nums"
          >
            <span className="dp-accent-ink">
              {t('placeOrdinal', { place: 1 })}
            </span>
            <span className="dp-stats-ramp w-14 2cols:w-16 h-2.5 rounded-[3px] -scale-x-100" />
            <span>{t('placeOrdinal', { place: ramp })}</span>
          </span>
        )}
      </div>

      {data && groups.length > 0 && (
        // A focusable box: ← and → step through the countries.
        <div
          className="dp-stats-scroll narrow-scrollbar flex-1 min-h-0 outline-none"
          tabIndex={0}
          onKeyDown={onKeyDown}
        >
          <table
            className="dp-stats-table dp-vd-table"
            style={tableStyle}
            onPointerOver={(event) => {
              if (event.pointerType === 'mouse') pick(event);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') setFocus(null);
            }}
            onClick={pick}
          >
            <caption className="sr-only">
              {tv('caption', { country: voterName, stage: stage.name })}
            </caption>
            <colgroup>
              <col style={{ width: size.rowhead }} />
              {groups.map((group) => (
                <React.Fragment key={group.id}>
                  <col style={{ width: size.gap }} />
                  {group.columns.map((col) => (
                    <col
                      key={col.id}
                      style={
                        fixedWidth(col) ? { width: fixedWidth(col) } : undefined
                      }
                    />
                  ))}
                </React.Fragment>
              ))}
            </colgroup>
            <thead>
              <tr className="dp-vd-groups">
                <th className="dp-stats-rowhead" aria-hidden="true" />
                {groups.map((group) => (
                  <React.Fragment key={group.id}>
                    <th className="dp-vd-gap" aria-hidden="true" />
                    <th scope="colgroup" colSpan={group.columns.length}>
                      <span className="dp-vd-group">
                        {group.swatch && (
                          <span
                            aria-hidden="true"
                            className={`dp-stats-swatch ${
                              group.swatch === 'jury' ? 'is-jury' : 'is-tele'
                            }`}
                          />
                        )}
                        {group.label}
                      </span>
                    </th>
                  </React.Fragment>
                ))}
              </tr>
              <tr className="dp-vd-cols">
                <th
                  scope="col"
                  className="dp-stats-rowhead"
                  aria-sort={ariaSort('run')}
                >
                  <span className="dp-stats-rowhead-in">
                    <span className="dp-stats-place" />
                    {sortButton('run', t('country'))}
                  </span>
                </th>
                {groups.map((group) => (
                  <React.Fragment key={group.id}>
                    <th className="dp-vd-gap" aria-hidden="true" />
                    {group.columns.map(header)}
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const country = countries.get(row.code);

                return (
                  <tr
                    key={row.code}
                    data-code={row.code}
                    className={focus?.code === row.code ? 'is-hl' : undefined}
                  >
                    <th scope="row" className="dp-stats-rowhead">
                      <span className="dp-stats-rowhead-in">
                        <span className="dp-stats-place">
                          {run.get(row.code)}
                        </span>
                        {country && (
                          <StatsFlag
                            country={country}
                            settings={flagSettings}
                          />
                        )}
                        <span className="dp-vd-name">
                          {country?.name ?? row.code}
                        </span>
                        <span aria-hidden="true" className="dp-vd-code">
                          {codes[row.code] ?? row.code}
                        </span>
                      </span>
                    </th>
                    {groups.map((group) => (
                      <React.Fragment key={group.id}>
                        <td className="dp-vd-gap" aria-hidden="true" />
                        {group.columns.map((col) => cell(row, col))}
                      </React.Fragment>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default VotingDataView;
