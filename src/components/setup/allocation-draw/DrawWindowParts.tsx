'use client';
import { Pin, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { memo } from 'react';

import type { DrawCopyContext, DrawErrorCopy, DrawFixId } from './drawCopy';
import { captionFor, groupLabel, groupText, introLines } from './drawCopy';
import {
  CeremonyState,
  DrawPhase,
  Placement,
  SLOT_GHOST_SRC,
} from './useDrawCeremony';

import Button from '@/components/common/Button';
import { useBoardRowLook } from '@/components/setup/hub/lineup/useBoardRowLook';
import type {
  DrawError,
  DrawInput,
  DrawPlan,
  DrawRules,
} from '@/state/allocationDraw/types';

/* ------------------------------------------------------------------ flags */

/** The size of every small flag in the window: pots, voters and slots. */
const FLAG_SIZE = 'w-[22px] h-5';

/** Loaded eagerly: the ceremony measures a flag before it flies it. */
export const DrawFlag: React.FC<{
  src: string;
  className?: string;
}> = ({ src, className = FLAG_SIZE }) => (
  <img
    src={src}
    alt=""
    aria-hidden="true"
    loading="eager"
    decoding="async"
    className={`flex-none object-contain ${className}`}
  />
);

/* ------------------------------------------------------------------- pots */

export interface PotGroupView {
  key: string;
  label: string;
  members: string[];
  fixedCount: number;
  isPreq: boolean;
}

interface PotsRegionProps {
  groups: PotGroupView[];
  phase: DrawPhase;
  activeKey: string | null;
  taken: ReadonlySet<string>;
  errorPotIndex: number | null;
  nameOf: (code: string) => string;
  flagSrcOf: (code: string) => string;
}

export const PotsRegion = memo(function PotsRegion({
  groups,
  phase,
  activeKey,
  taken,
  errorPotIndex,
  nameOf,
  flagSrcOf,
}: PotsRegionProps) {
  const t = useTranslations('setup.allocationDraw');
  const idle = phase === 'ready' || phase === 'error';

  return (
    <section
      aria-label={t('cuPots')}
      data-pots
      className="dp-dw-pots flex-none flex overflow-x-auto rounded-[14px] [scrollbar-width:none] 2cols:grid 2cols:grid-flow-col 2cols:auto-cols-[minmax(150px,1fr)] 2cols:[scrollbar-width:thin]"
    >
      {groups.map((group, gi) => {
        const left = group.members.filter((c) => !taken.has(c)).length;
        const isErr =
          errorPotIndex !== null &&
          !group.isPreq &&
          gi - (groups[0]?.isPreq ? 1 : 0) === errorPotIndex;

        return (
          <div
            key={group.key}
            data-pg={group.key}
            className={`dp-dw-pg ${
              phase === 'drawing' && activeKey === group.key ? 'is-active' : ''
            } ${isErr ? 'is-err' : ''} flex-none min-w-0 px-3 pb-3 pt-2.5`}
          >
            <div className="flex justify-between items-baseline gap-2 mb-2">
              <span className="dp-dw-pg-name text-[13.5px] tracking-[-.01em] font-extrabold whitespace-nowrap truncate min-w-0">
                {group.label}
              </span>
              <span className="text-[12.5px] font-semibold text-white/75 whitespace-nowrap tabular-nums">
                {idle
                  ? group.fixedCount > 0
                    ? t('potCountFixed', {
                        count: group.members.length,
                        fixed: group.fixedCount,
                      })
                    : group.members.length
                  : left > 0
                  ? t('left', { count: left })
                  : t('done')}
              </span>
            </div>
            <div className="dp-dw-pg-list grid grid-cols-[repeat(3,22px)] 2cols:flex 2cols:flex-col">
              {group.members.map((code) => (
                <span
                  key={code}
                  data-pc={code}
                  title={nameOf(code)}
                  className={`dp-dw-pc ${
                    taken.has(code) ? 'is-taken' : ''
                  } flex items-center gap-2 2cols:h-[21px] min-w-0 text-[13px] font-bold text-white`}
                >
                  <DrawFlag
                    src={flagSrcOf(code)}
                    className={`dp-dw-pc-flag ${FLAG_SIZE}`}
                  />
                  <span className="dp-dw-pc-name hidden 2cols:block truncate">
                    {nameOf(code)}
                  </span>
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
});

/* -------------------------------------------------------------- spotlight */

interface SpotlightProps {
  phase: DrawPhase;
  input: DrawInput;
  plan: DrawPlan | null;
  error: DrawErrorCopy | null;
  group: CeremonyState['group'];
  last: CeremonyState['last'];
  copy: DrawCopyContext;
  flagSrcOf: (code: string) => string;
  votesWarning: string | null;
  onFix: (id: DrawFixId) => void;
}

/** The room between the pots and the semis is the spotlight's. */
const SPOTLIGHT_CLASS =
  'relative z-10 flex-1 flex-shrink-0 basis-auto flex items-center justify-center dp-dw-spotlight';

export const Spotlight = memo(function Spotlight({
  phase,
  input,
  plan,
  error,
  group,
  last,
  copy,
  flagSrcOf,
  votesWarning,
  onFix,
}: SpotlightProps) {
  const t = useTranslations('setup.allocationDraw');

  if (phase === 'error' && error) {
    return (
      <section className={SPOTLIGHT_CLASS}>
        <div
          role="alert"
          className="dp-dw-err w-full max-w-[700px] flex gap-2.5 2cols:gap-3.5 p-3.5 2cols:px-[18px] 2cols:py-4 rounded-[14px]"
        >
          <TriangleAlert className="size-[22px] flex-none mt-0.5 text-[var(--badge-red-ink)]" />
          <div className="min-w-0">
            <h3 className="m-0 text-[17.5px] font-extrabold tracking-[-.015em] text-white">
              {error.title}
            </h3>
            <p className="mt-[5px] mb-0 text-[13.5px] font-semibold text-white/70 leading-[1.45] text-pretty">
              {error.text}
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {error.fixes.map((fix) => (
                <Button
                  key={fix.id}
                  variant={fix.primary ? 'cta' : 'surface'}
                  size="sm"
                  onClick={() => onFix(fix.id)}
                >
                  {fix.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (phase === 'ready') {
    return (
      <section className={SPOTLIGHT_CLASS}>
        <div className="w-full max-w-[660px] 2cols:text-center">
          <h3 className="m-0 mb-2 text-[20px] 2cols:text-[24px] font-extrabold tracking-[-.022em] leading-[1.25] text-balance text-white">
            {t('readyHeading', {
              count: input.entrants.length,
              semis: input.semis.length,
            })}
          </h3>
          {introLines(copy, input).map((line) => (
            <p
              key={line}
              className="m-0 mt-1 text-[14px] font-semibold text-white/80 leading-[1.4] text-pretty"
            >
              {line}
            </p>
          ))}
        </div>
      </section>
    );
  }

  if (phase === 'done' && plan) {
    return (
      <section className={SPOTLIGHT_CLASS}>
        <div className="flex flex-col items-center gap-3.5 max-w-[720px] text-center">
          <div className="min-w-0">
            <h3 className="m-0 text-[20px] 2cols:text-[24px] font-extrabold tracking-[-.022em] leading-[1.25] text-white">
              {t('drawComplete')}
            </h3>
            <p className="mt-1.5 mb-0 text-[14px] font-semibold text-white/80">
              {input.semis
                .map((s) => `${s.name}: ${plan.sizes[s.id]}`)
                .join(', ')}
            </p>
          </div>
          {votesWarning && (
            <div
              role="status"
              className="dp-dw-warn flex gap-2 items-center justify-center px-3 py-[9px] rounded-[10px] text-[13px] font-bold text-white text-pretty"
            >
              <TriangleAlert className="size-4 flex-none text-[var(--badge-amber-ink)]" />
              <span>{votesWarning}</span>
            </div>
          )}
        </div>
      </section>
    );
  }

  // A running order is twice as tall as two halves: the drawn country gives
  // it room, whatever the window's height.
  const isCompact = input.rules.order === 'positions';

  // Drawing: the GSAP timelines mutate these nodes; React re-renders them to the same values.
  const stepName = last ? copy.nameOf(last.code) : '';
  const [capSemi, capHalf] = last ? captionFor(copy, last) : ['', ''];

  return (
    <section className={SPOTLIGHT_CLASS} data-compact={isCompact || undefined}>
      <div className="w-full flex flex-col items-center gap-3">
        <p
          data-spot="group"
          className="m-0 min-h-[20px] text-[13px] 2cols:text-[14px] font-semibold text-white/80 text-center text-pretty"
        >
          <b
            data-spot="group-name"
            className="mr-1.5 font-extrabold text-white"
          >
            {group ? groupLabel(copy, group, input.rules) : ''}
          </b>{' '}
          <span data-spot="group-text">
            {group ? groupText(copy, group, input) : ''}
          </span>
        </p>
        <div
          data-spot="stage"
          className="flex items-center gap-3.5 2cols:gap-[22px]"
        >
          <img
            data-spot="flag"
            src={last ? flagSrcOf(last.code) : SLOT_GHOST_SRC}
            alt=""
            aria-hidden="true"
            decoding="sync"
            className="dp-dw-spot-flag flex-none object-contain"
            style={{ opacity: last ? 1 : 0 }}
          />
          <div className="flex flex-col gap-1 min-w-0 2cols:min-w-[240px]">
            <div
              data-spot="name"
              className="dp-dw-spot-name font-extrabold tracking-[-.025em] min-h-[1.15em] leading-[1.15] text-balance text-white"
            >
              {stepName}
            </div>
            <div
              data-spot="cap"
              className="flex flex-wrap items-center min-h-[24px] text-[15px] 2cols:text-[18px] font-bold leading-[1.3]"
            >
              <span
                data-spot="cap-semi"
                className="dp-accent-ink"
                style={{ opacity: last ? 1 : 0 }}
              >
                {capSemi}
              </span>
              <span
                data-spot="cap-half"
                className="dp-dw-cap-half text-white"
                style={{
                  display: capHalf ? '' : 'none',
                  opacity: last ? 1 : 0,
                }}
              >
                {capHalf}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});

/* ------------------------------------------------------------------ semis */

export interface LaneView {
  key: string;
  label: string;
  size: number;
  numbered: boolean;
}

/** A semi's line of names: its voters, or the countries fixed in it. */
const PANEL_LINE_CLASS =
  'flex flex-wrap items-center gap-x-2 gap-y-1 2cols:flex-nowrap 2cols:gap-x-3.5 min-h-[30px] py-1 border-t border-hair';
const PANEL_LABEL_CLASS =
  'flex-none whitespace-nowrap text-[12.5px] font-semibold text-white/75';

interface SemisRegionProps {
  phase: DrawPhase;
  input: DrawInput;
  rules: DrawRules;
  sizes: Record<string, number>;
  placed: Record<string, Placement>;
  votes: Record<string, string[]>;
  error: DrawError | null;
  laneDefs: (stageId: string, size: number) => LaneView[];
  nameOf: (code: string) => string;
  flagSrcOf: (code: string) => string;
}

export const SemisRegion = memo(function SemisRegion({
  phase,
  input,
  rules,
  sizes,
  placed,
  votes,
  error,
  laneDefs,
  nameOf,
  flagSrcOf,
}: SemisRegionProps) {
  const t = useTranslations('setup.allocationDraw');
  const idle = phase === 'ready' || phase === 'error';
  const done = phase === 'done';
  const look = useBoardRowLook();
  const placedByLane = new Map<string, Map<number, [string, Placement]>>();

  Object.entries(placed).forEach(([code, p]) => {
    if (!placedByLane.has(p.lane)) placedByLane.set(p.lane, new Map());
    placedByLane.get(p.lane)!.set(p.slot, [code, p]);
  });

  return (
    <section
      aria-label={t('cuSemisTitle')}
      className="flex-none grid gap-2 2cols:gap-3 content-start"
      style={{
        gridTemplateColumns: `repeat(${Math.max(
          1,
          input.semis.length,
        )}, minmax(0, 1fr))`,
      }}
    >
      {input.semis.map((semi) => {
        const size = sizes[semi.id] ?? 0;
        const fixedLeft = input.entrants.filter(
          (e) => e.fixed === semi.id && !(e.code in placed),
        );
        const placedCount = Object.values(placed).filter(
          (p) => p.stageId === semi.id,
        ).length;
        const voteList =
          rules.preq === 'none'
            ? null
            : votes[semi.id] ??
              (rules.preq === 'all'
                ? input.preq.map((p) => p.code)
                : input.preq
                    .filter((p) => p.votesIn === semi.id)
                    .map((p) => p.code));
        const isErr =
          !!error && 'stageId' in error && error.stageId === semi.id;
        const errCodes = new Set(isErr && 'codes' in error ? error.codes : []);
        const pinnedVoters = new Set(
          input.preq.filter((p) => p.votesIn === semi.id).map((p) => p.code),
        );

        return (
          <div
            key={semi.id}
            data-panel={semi.id}
            className={`dp-dw-sp ${
              isErr ? 'is-err' : ''
            } rounded-[14px] p-2.5 2cols:px-3.5 2cols:py-3 min-w-0`}
          >
            <div className="flex flex-col items-start 2cols:flex-row 2cols:justify-between 2cols:items-baseline gap-0 2cols:gap-2 mb-1.5">
              <span className="text-[15px] 2cols:text-[17.5px] font-extrabold tracking-[-.02em] text-white">
                {semi.name}
              </span>
              <span className="text-[12px] 2cols:text-[12.5px] font-semibold text-white/75 tabular-nums whitespace-nowrap">
                {idle
                  ? t('countries', { count: size })
                  : t('ofTotal', { placed: placedCount, total: size })}
              </span>
            </div>

            {voteList && (
              <div className={PANEL_LINE_CLASS}>
                <span className={PANEL_LABEL_CLASS}>{t('votesHere')}</span>
                <div
                  data-vl={semi.id}
                  className="flex flex-wrap gap-x-1.5 gap-y-1 2cols:gap-x-3.5 min-w-0"
                >
                  {voteList.length === 0 && (
                    <span
                      data-vl-empty
                      className="text-[12.5px] font-semibold text-white/75"
                    >
                      {t('drawnFirst')}
                    </span>
                  )}
                  {voteList.map((code) => (
                    <span
                      key={code}
                      title={nameOf(code)}
                      className={`dp-dw-name ${
                        errCodes.has(code) ? 'is-bad' : ''
                      }`}
                    >
                      <DrawFlag src={flagSrcOf(code)} />
                      <span className="hidden 2cols:inline">
                        {nameOf(code)}
                      </span>
                      {pinnedVoters.has(code) && (
                        <Pin className="dp-accent-ink hidden 2cols:block size-3 flex-none" />
                      )}
                    </span>
                  ))}
                  <span
                    data-vl-pending
                    className="dp-dw-name"
                    style={{ display: 'none' }}
                    aria-hidden="true"
                  >
                    <img
                      src={SLOT_GHOST_SRC}
                      alt=""
                      className={`flex-none object-contain ${FLAG_SIZE}`}
                    />
                    <span data-vl-name className="hidden 2cols:inline" />
                  </span>
                </div>
              </div>
            )}

            {fixedLeft.length > 0 && (
              <div className={PANEL_LINE_CLASS}>
                <span className={PANEL_LABEL_CLASS}>{t('fixed')}</span>
                <div className="flex flex-wrap gap-x-1.5 gap-y-1 2cols:gap-x-3.5 min-w-0">
                  {fixedLeft.map((e) => (
                    <span
                      key={e.code}
                      data-fx={e.code}
                      title={nameOf(e.code)}
                      className={`dp-dw-name ${
                        errCodes.has(e.code) ? 'is-bad' : ''
                      }`}
                    >
                      <DrawFlag src={flagSrcOf(e.code)} />
                      <span className="hidden 2cols:inline">
                        {nameOf(e.code)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div
              className={`grid gap-2.5 2cols:gap-4 mt-1.5 ${
                rules.order === 'halves' ? '2cols:grid-cols-2' : ''
              }`}
            >
              {laneDefs(semi.id, size).map((lane) => {
                const slots = placedByLane.get(lane.key);

                return (
                  <div
                    key={lane.key}
                    data-lane={lane.key}
                    className="dp-dw-lane min-w-0"
                  >
                    <div className="dp-dw-lane-name mb-1.5 text-[12.5px] font-bold">
                      {lane.label}
                    </div>
                    <div
                      className={`dp-dw-slots grid ${
                        lane.numbered ? 'dp-dw-slots--columns' : ''
                      } ${
                        done
                          ? 'grid-cols-1 2cols:grid-cols-2'
                          : 'grid-cols-4 2cols:grid-cols-2'
                      }`}
                      style={
                        lane.numbered
                          ? ({
                              '--rows': Math.ceil(lane.size / 2),
                            } as React.CSSProperties)
                          : undefined
                      }
                    >
                      {Array.from({ length: lane.size }, (_, k) => {
                        const entry = slots?.get(k);
                        const code = entry?.[0];

                        return (
                          <div
                            key={k}
                            className="flex min-w-0 items-center gap-1.5"
                          >
                            {lane.numbered && (
                              <span className="hidden 2cols:block flex-none w-[17px] text-right text-[12px] font-bold text-white/75 tabular-nums">
                                {k + 1}
                              </span>
                            )}
                            <span
                              data-slot={`${lane.key}-${k}`}
                              title={code ? nameOf(code) : undefined}
                              className={`dp-dw-slot ${code ? 'is-on' : ''} ${
                                look.rounded ? 'rounded-full' : 'rounded-[3px]'
                              } relative flex flex-1 min-w-0 items-center ${
                                // Eight rows of a running order: a little lower.
                                lane.numbered ? 'dp-dw-slot--low' : ''
                              } ${
                                done
                                  ? 'pl-[5px]'
                                  : 'justify-center 2cols:justify-start 2cols:pl-[5px]'
                              }`}
                            >
                              {/* The theme's board row, wiped in from the
                                  flag once it has landed. */}
                              <span
                                data-slot-row
                                className={`dp-dw-row dp-scoreboard-font bg-countryItem-juryBg text-countryItem-juryCountryText ${
                                  look.rounded
                                    ? 'rounded-full'
                                    : 'rounded-[3px]'
                                } ${
                                  done
                                    ? 'pl-[31px] pr-1.5'
                                    : '2cols:pl-[31px] 2cols:pr-1.5'
                                } absolute inset-0 flex items-center gap-1`}
                                style={look.rowStyle}
                              >
                                <span
                                  data-slot-name
                                  className={`${
                                    done ? 'block' : 'hidden 2cols:block'
                                  } ${
                                    look.uppercase
                                      ? 'dp-dw-row-name uppercase'
                                      : 'text-[12.5px]'
                                  } flex-1 min-w-0 truncate font-bold`}
                                >
                                  {code ? nameOf(code) : ''}
                                </span>
                                <Pin
                                  data-slot-pin
                                  className="hidden 2cols:block size-3 flex-none opacity-70"
                                  style={{
                                    display: entry?.[1].fixed
                                      ? undefined
                                      : 'none',
                                  }}
                                />
                              </span>
                              <img
                                src={code ? flagSrcOf(code) : SLOT_GHOST_SRC}
                                alt=""
                                aria-hidden="true"
                                decoding="sync"
                                className={`relative flex-none object-contain ${FLAG_SIZE}`}
                              />
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
});
