'use client';
import React, { useMemo, useRef } from 'react';

import {
  EntryStatus,
  ParticipantsElement as ParticipantsElementModel,
} from '../model/design';
import { statusGroups, StatusGroup } from '../model/entryStatuses';
import { fitHearts, fitName, fitNamedHearts } from '../model/heartsFit';
import { useDesignData } from '../render/DesignDataContext';
import { FitArea, useFitArea } from '../render/fitArea';

import {
  guessNameEm,
  Heart,
  NameProbe,
  RowCountry,
  useNameWidths,
  useRowLook,
} from './CountryRow';

const NO_ONE: never[] = [];
/** Out: still told apart, but not in. */
const DIM = 0.5;

/** "New" and "Back" on a heart's foot. */
const Tag: React.FC<{ cell: number; isRound: boolean; children: string }> = ({
  cell,
  isRound,
  children,
}) => (
  <span
    style={{
      position: 'absolute',
      bottom: 0,
      left: '50%',
      transform: 'translateX(-50%)',
      padding: `${cell * 0.045}px ${cell * 0.085}px`,
      borderRadius: isRound ? 999 : cell * 0.03,
      fontSize: cell * 0.17,
      fontWeight: 700,
      lineHeight: 1,
      whiteSpace: 'nowrap',
      background: 'var(--design-accent, #ffffff)',
      color: 'var(--design-accent-ink, #111111)',
    }}
  >
    {children}
  </span>
);

interface LookProps {
  el: ParticipantsElementModel;
  area: FitArea;
  groups: StatusGroup<RowCountry>[];
  isRound: boolean;
}

const titleSize = (area: FitArea) => (area.w > 1300 ? 40 : 36);

/** Hearts only: everyone who's in, then the others on one line. */
const Poster: React.FC<LookProps> = ({ el, area, groups, isRound }) => {
  const main = groups.filter((g) => g.isIn).flatMap((g) => g.entries);
  const others = groups.filter((g) => !g.isIn);
  const title = titleSize(area);
  const fit = fitHearts({
    width: area.w,
    height: area.h,
    main: main.length,
    others: others.map((g) => g.entries.length),
    title,
  });
  const tagOf = (status: EntryStatus) =>
    status === 'new' || status === 'back'
      ? el.labels?.[`${status}Tag`]
      : undefined;
  const sorted = groups
    .filter((g) => g.isIn)
    .flatMap((g) => g.entries.map((entry) => ({ entry, status: g.status })))
    .sort((a, b) => a.entry.name.localeCompare(b.entry.name));

  return (
    <div className="flex h-full flex-col justify-between">
      <div
        className="grid justify-start"
        style={{
          gridTemplateColumns: `repeat(${fit.columns}, ${fit.pitch}px)`,
          rowGap: fit.rowGap,
        }}
      >
        {sorted.map(({ entry, status }) => {
          const tag = tagOf(status);

          return (
            <div
              key={entry.code}
              className="flex items-center"
              style={{
                width: fit.pitch,
                height: fit.row,
                paddingLeft: fit.inset,
              }}
            >
              <div
                className="relative flex-none"
                style={{ width: fit.heart, height: fit.heart }}
              >
                <Heart
                  country={entry}
                  size={fit.heart}
                  white={el.use2026WhiteHeart}
                />
                {tag && (
                  <Tag cell={fit.cell} isRound={isRound}>
                    {tag}
                  </Tag>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {others.length > 0 && (
        <div
          className="flex"
          style={{ gap: fit.small * 0.5, paddingLeft: fit.inset }}
        >
          {others.map((g) => (
            <div key={g.status} className="min-w-0">
              <div
                style={{
                  height: title * 1.45,
                  fontSize: title,
                  fontWeight: 700,
                  lineHeight: 1,
                  whiteSpace: 'nowrap',
                }}
              >
                {el.labels?.[g.status]}
              </div>
              <div className="flex" style={{ marginLeft: -fit.small * 0.05 }}>
                {g.entries.map((entry) => (
                  <div
                    key={entry.code}
                    className="grid place-items-center"
                    style={{
                      width: fit.small,
                      height: fit.small * 0.95,
                      opacity: g.status === 'out' ? DIM : 1,
                    }}
                  >
                    <div
                      style={{
                        width: fit.small * 0.9,
                        height: fit.small * 0.9,
                      }}
                    >
                      <Heart
                        country={entry}
                        size={fit.small * 0.9}
                        white={el.use2026WhiteHeart}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const wordsOf = (name: string) => name.split(/\s+/).filter(Boolean);

/** A name under each heart, and a group of its own for every status. */
const Named: React.FC<LookProps & { uppercase: boolean }> = ({
  el,
  area,
  groups,
  uppercase,
}) => {
  const probeRef = useRef<HTMLDivElement | null>(null);
  const words = useMemo(
    () => [
      ...new Set(
        groups.flatMap((g) => g.entries.flatMap(({ name }) => wordsOf(name))),
      ),
    ],
    [groups],
  );
  const widths = useNameWidths(probeRef, `${words.join('|')}:${uppercase}`);
  // Only who's simply in has no title.
  const main = groups.find((g) => g.status === 'in');
  const rest = groups.filter((g) => g !== main);
  const fit = fitNamedHearts(area.w, area.h, [
    { count: main?.entries.length ?? 0, titleEm: 0 },
    ...rest.map((g) => ({
      count: g.entries.length,
      titleEm: guessNameEm(el.labels?.[g.status] ?? '', false),
    })),
  ]);
  const cells = (group: StatusGroup<RowCountry>) =>
    group.entries.map((entry) => {
      const isOut = group.status === 'out';
      const size = fitName(
        wordsOf(entry.name).map(
          (word) => widths?.get(word) ?? guessNameEm(word, uppercase),
        ),
        fit.cell * 0.97,
        fit.name,
      );

      return (
        <div
          key={entry.code}
          className="flex flex-col items-center"
          style={{ width: fit.cell, height: fit.row }}
        >
          <div
            style={{
              width: fit.heart,
              height: fit.heart,
              opacity: isOut ? DIM : 1,
            }}
          >
            <Heart
              country={entry}
              size={fit.heart}
              white={el.use2026WhiteHeart}
            />
          </div>
          <span
            className={`dp-scoreboard-font font-bold ${
              uppercase ? 'uppercase' : ''
            }`}
            style={{
              width: fit.cell,
              marginTop: fit.name * 0.05,
              fontSize: size,
              lineHeight: 1.02,
              textAlign: 'center',
              textWrap: 'balance',
              opacity: isOut ? 0.7 : 1,
            }}
          >
            {entry.name}
          </span>
        </div>
      );
    });

  return (
    <>
      {main && <div className="flex flex-wrap">{cells(main)}</div>}
      {fit.lines.map((line) => (
        <div
          key={line[0].group}
          className="flex"
          style={{ gap: fit.cell * 0.4 }}
        >
          {line.map(({ group, span }) => (
            <div key={rest[group].status} style={{ width: span * fit.cell }}>
              <div
                style={{
                  height: fit.title * 2.1,
                  paddingTop: fit.title * 0.55,
                  paddingLeft: fit.cell * 0.11,
                  fontSize: fit.title,
                  fontWeight: 700,
                  lineHeight: 1,
                  whiteSpace: 'nowrap',
                }}
              >
                {el.labels?.[rest[group].status]}
              </div>
              <div className="flex flex-wrap">{cells(rest[group])}</div>
            </div>
          ))}
        </div>
      ))}
      <NameProbe probeRef={probeRef} names={words} uppercase={uppercase} />
    </>
  );
};

/**
 * Who takes part, as hearts: the bound contest's line-up with the document's
 * statuses, and the countries it adds.
 */
const HeartsElement: React.FC<{ el: ParticipantsElementModel }> = ({ el }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { participants = NO_ONE } = useDesignData();
  const { area, measured } = useFitArea(rootRef, el.h !== undefined);
  const look = useRowLook();
  const groups = useMemo(
    () => statusGroups<RowCountry>(participants, el.extra ?? [], el.statuses),
    [participants, el.extra, el.statuses],
  );
  const props = { el, groups, isRound: look.rounded };

  return (
    <div
      ref={rootRef}
      data-fit-pending={!measured ? '' : undefined}
      className="relative h-full w-full"
      style={{ color: el.ink ?? '#ffffff' }}
    >
      {area &&
        (el.names ? (
          <Named {...props} area={area} uppercase={look.uppercase} />
        ) : (
          <Poster {...props} area={area} />
        ))}
    </div>
  );
};

export default HeartsElement;
