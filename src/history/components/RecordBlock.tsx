'use client';
import { ChevronRight, Image as ImageIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { competitionRanks } from '../stats/votesView';

import HistoryLink from './HistoryLink';
import { HistoryRow, HistoryRowTone } from './HistoryRow';
import { useHistoryShare } from './historyShare';

import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import { buildRecordDesign } from '@/graphics/templates/history';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import type { ShareImageAspectRatio } from '@/state/generalStore';

export type RecordRow = {
  key: string;
  code: string;
  name: string;
  /** A flag of its own (a custom entry's). */
  flag?: string;
  /** What the ranks go by, and what the box shows without a `cap`. */
  value: number;
  cap?: string;
  tone: HistoryRowTone;
  to: string;
  line: string;
  /** The part of `line` to stress (the artist). */
  strong?: string;
  /** The share image's grid (nul points): the year under the flag. */
  year?: number;
};

/** `line` with its stressed part. */
const Line: React.FC<{ row: RecordRow }> = ({ row }) => {
  const at = row.strong ? row.line.indexOf(row.strong) : -1;

  if (!row.strong || at < 0) return <>{row.line}</>;

  return (
    <>
      {row.line.slice(0, at)}
      <b className="font-bold text-white">{row.strong}</b>
      {row.line.slice(at + row.strong.length)}
    </>
  );
};

/**
 * One of the records: its heading with the share image, the rows as the
 * theme's board rows, "All N". History's and the fan's own (`YoursRecords`).
 */
const RecordBlock: React.FC<{
  title: string;
  why?: string;
  rows: RecordRow[];
  /** Rows shown before "All N" on phones. */
  first?: number;
  /** Wide screens show only the first ones too (lists with long ties). */
  short?: boolean;
  ranked?: boolean;
  columns?: boolean;
  count?: boolean;
  /** The share image's second line: the series and its years, or the era. */
  span: string;
  /** Rows on the share image at most (long ties); all by default. */
  shareMax?: number;
  /** The share image as a grid of flags, under its own title. */
  grid?: { title: string; subtitle: string };
}> = ({
  title,
  why,
  rows,
  first = 5,
  short = false,
  ranked = true,
  columns,
  count,
  span,
  shareMax,
  grid,
}) => {
  const t = useTranslations('history');
  const look = useBoardRowLook();
  const wide = useMediaQuery('(min-width: 576px)');
  const [all, setAll] = useState(false);
  const { openImage } = useHistoryShare();
  const ranks = competitionRanks(rows, (r) => r.value);
  const cut = (!wide || short) && rows.length > first;
  const shown = cut && !all ? rows.slice(0, first) : rows;

  const share = () => {
    const input = {
      title: grid?.title ?? title,
      subtitle: grid?.subtitle ?? span,
      grid: !!grid,
      rows: rows.slice(0, shareMax).map((row, i) => ({
        code: row.code,
        name: row.name,
        ...(row.flag ? { flag: row.flag } : {}),
        value: row.cap ?? String(row.value),
        tone: row.tone,
        line: grid ? String(row.year ?? '') : row.line,
        ...(ranked ? { rank: ranks[i] } : {}),
      })),
    };

    openImage({
      name: input.title,
      design: (aspectRatio: ShareImageAspectRatio) =>
        buildRecordDesign(aspectRatio, input),
    });
  };

  return (
    <div className="min-w-0">
      <div className="mb-1 mt-3 flex items-center gap-2">
        <h4 className="min-w-0 flex-1 text-[15px] font-extrabold tracking-[-0.01em]">
          {title}
          {count && (
            <span className="ml-1.5 text-[12.5px] font-semibold text-white/55">
              {rows.length}
            </span>
          )}
        </h4>
        {rows.length > 0 && (
          <button
            type="button"
            onClick={share}
            aria-label={t('share.record', { list: title })}
            title={t('share.record', { list: title })}
            className="grid size-8 flex-none place-items-center rounded-[10px] text-white/55 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
          >
            <ImageIcon className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {why && (
        <p className="mb-2 text-[12px] font-semibold leading-[1.45] text-white/55">
          {why}
        </p>
      )}
      <ol className={columns ? 'lg:columns-2 lg:gap-6' : ''}>
        {shown.map((row, i) => (
          <li key={row.key} className="break-inside-avoid">
            <HistoryLink
              to={row.to}
              className="group grid grid-cols-[26px_minmax(0,1fr)] items-center gap-x-2 rounded-xl py-[3px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <span className="text-right text-[13px] font-extrabold tabular-nums text-white/55">
                {ranked ? ranks[i] : ''}
              </span>
              <HistoryRow
                code={row.code}
                name={row.name}
                flag={row.flag}
                cap={row.cap ?? row.value}
                tone={row.tone}
                look={look}
                className="transition-[box-shadow,transform] group-hover:-translate-y-px group-hover:shadow-[0_2px_8px_rgb(0_0_0/25%)]"
              />
              <span className="col-start-2 min-w-0 truncate pb-1 pl-3.5 pt-0.5 text-[12px] font-semibold text-white/70">
                <Line row={row} />
              </span>
            </HistoryLink>
          </li>
        ))}
      </ol>
      {cut && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="ml-[34px] mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {all
            ? t('country.votes.showFewer')
            : t('records.showAll', { count: rows.length })}
          <ChevronRight
            className={`size-[15px] ${all ? '-rotate-90' : ''}`}
            aria-hidden
          />
        </button>
      )}
    </div>
  );
};

export default RecordBlock;
