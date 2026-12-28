import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useRef } from 'react';

import StatsFlag, { EntryFlag, useFlagSettings } from './StatsFlag';
import { TopPointsChannel, TopPointsData } from './topPointsData';

import { getShortCodes } from '@/data/countries/shortCodes';
import { useChosenShortCodes } from '@/hooks/useChosenShortCodes';
import { Country, VotingCountry } from '@/models';

export type TopPointsShow = 'jury' | 'televote';

interface TopPointsViewProps {
  data: TopPointsData;
  /** The stage's entries in final order. */
  ranked: readonly Country[];
  /** Every voter of the stage: the givers' flags and codes. */
  voters: readonly VotingCountry[];
  /** The one list a narrow screen shows (the switch above it). */
  show: TopPointsShow;
  /** An entry picked: the Votes tab opens on it. */
  onOpen: (code: string) => void;
  /** A giver picked: the Voting data tab opens on it. */
  onOpenVoter?: (code: string) => void;
}

/**
 * Who got the stage's top score (a 12 in the usual system) and from whom:
 * one row per entry that got any, most first (ties by final place), the
 * count once per group, the givers as flag chips. Jury and televote side by
 * side, or the one picked in the switch on narrow screens (CSS,
 * `data-show`). Pointing at (or tapping) a country lights it everywhere it
 * appears, so a voter's jury and televote top scores are one glance apart.
 * An entry's name opens it in the Votes tab; a giver opens its Voting data
 * (with a mouse at once, on touch with a second tap, the first lights it).
 */
const TopPointsView = ({
  data,
  ranked,
  voters,
  show,
  onOpen,
  onOpenVoter,
}: TopPointsViewProps) => {
  const t = useTranslations('simulation.finalStats');
  const flagSettings = useFlagSettings();
  const { lists } = data;
  const split = lists.length > 1;

  const chosenShortCodes = useChosenShortCodes();
  const byCode = useMemo(() => {
    const map = new Map<string, Country | VotingCountry>();

    voters.forEach((voter) => map.set(voter.code, voter));
    ranked.forEach((country) => map.set(country.code, country));

    return map;
  }, [ranked, voters]);
  const codes = useMemo(
    () => getShortCodes(Array.from(byCode.values()), chosenShortCodes),
    [byCode, chosenShortCodes],
  );

  const channelName = (channel: TopPointsChannel) =>
    channel === 'jury'
      ? t('jury')
      : channel === 'televote'
      ? t('televote')
      : t('combined');

  // --- Lighting a country everywhere: classes on the DOM, no re-render.
  const rootRef = useRef<HTMLDivElement>(null);
  const litRef = useRef<string | null>(null);

  const light = useCallback((code: string | null) => {
    const root = rootRef.current;

    if (!root || litRef.current === code) return;
    if (litRef.current) {
      root
        .querySelectorAll(`[data-code="${litRef.current}"]`)
        .forEach((el) => el.classList.remove('is-hl'));
    }
    if (code) {
      root
        .querySelectorAll(`[data-code="${code}"]`)
        .forEach((el) => el.classList.add('is-hl'));
    }
    litRef.current = code;
  }, []);

  // Another stage: the rows hold other countries now.
  useEffect(() => {
    rootRef.current
      ?.querySelectorAll('.is-hl')
      .forEach((el) => el.classList.remove('is-hl'));
    litRef.current = null;
  }, [data]);

  // The last pointer's kind: a mouse click on a giver opens it, a tap
  // lights it first.
  const pointerTypeRef = useRef<string>('mouse');

  const codeFromEvent = (event: React.SyntheticEvent) =>
    ((event.target as Element).closest('[data-code]') as HTMLElement | null)
      ?.dataset.code ?? null;

  return (
    <div className="dp-stats-scroll narrow-scrollbar h-full">
      <div
        ref={rootRef}
        className="dp-top"
        data-cols={lists.length}
        data-show={split ? show : undefined}
        onPointerOver={(event) => {
          if (event.pointerType === 'mouse') light(codeFromEvent(event));
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') light(null);
        }}
        onPointerDown={(event) => {
          pointerTypeRef.current = event.pointerType;
        }}
        onClick={(event) => {
          const code = codeFromEvent(event);
          const giver = (event.target as Element).closest('.dp-top-chip');

          if (
            giver &&
            code &&
            onOpenVoter &&
            (pointerTypeRef.current === 'mouse' || litRef.current === code)
          ) {
            onOpenVoter(code);

            return;
          }
          light(code);
        }}
      >
        {lists.map((list) => (
          <section
            key={list.channel}
            data-g={list.channel}
            className="dp-top-col"
            aria-label={channelName(list.channel)}
          >
            <header className="dp-top-head">
              <span className="inline-flex items-center gap-1.5">
                {split && (
                  <span
                    aria-hidden="true"
                    className={`dp-stats-swatch ${
                      list.channel === 'jury' ? 'is-jury' : 'is-tele'
                    }`}
                  />
                )}
                {channelName(list.channel)}
              </span>
              {list.top !== null && (
                <span className="dp-top-head-top">
                  {t('topPoints.points', { points: list.top })}
                </span>
              )}
            </header>

            {list.top === null ? (
              <p className="dp-top-note">{t('topPoints.noBallots')}</p>
            ) : (
              <>
                <ol className="dp-top-list">
                  {list.rows.map((row, index) => {
                    const country = byCode.get(row.code);
                    const name = country?.name ?? row.code;
                    const groupStart =
                      index === 0 || list.rows[index - 1].count !== row.count;

                    return (
                      <li
                        key={row.code}
                        className="dp-top-row"
                        data-group-start={groupStart ? '' : undefined}
                      >
                        <span aria-hidden="true" className="dp-top-count">
                          {groupStart ? row.count : ''}
                        </span>
                        <button
                          type="button"
                          data-code={row.code}
                          className="dp-top-who"
                          aria-label={t('topPoints.rowLabel', {
                            country: name,
                            count: row.count,
                          })}
                          title={t('topPoints.open')}
                          onClick={() => onOpen(row.code)}
                        >
                          {country && (
                            <EntryFlag
                              country={country}
                              settings={flagSettings}
                            />
                          )}
                          <span className="dp-stats-name">{name}</span>
                        </button>
                        <ul
                          className="dp-top-givers"
                          aria-label={t('topPoints.from')}
                        >
                          {row.givers.map((giver) => {
                            const voter = byCode.get(giver.code);

                            return (
                              <li
                                key={giver.code}
                                data-code={giver.code}
                                className={`dp-top-chip${
                                  onOpenVoter ? ' cursor-pointer' : ''
                                }`}
                                title={
                                  onOpenVoter
                                    ? t('votingData.openVoter', {
                                        country: giver.name,
                                      })
                                    : undefined
                                }
                              >
                                {voter && (
                                  <StatsFlag
                                    country={voter}
                                    settings={flagSettings}
                                    size="sm"
                                  />
                                )}
                                <span className="dp-top-chip-name">
                                  {giver.name}
                                </span>
                                <span
                                  aria-hidden="true"
                                  className="dp-top-chip-code"
                                >
                                  {codes[giver.code] ??
                                    giver.code.toUpperCase()}
                                </span>
                                {giver.times > 1 && (
                                  <span className="dp-top-times">
                                    ×{giver.times}
                                  </span>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </li>
                    );
                  })}
                </ol>
                {list.without.length > 0 && (
                  <p className="dp-top-without">
                    <span className="dp-top-without-label">
                      {t('topPoints.without')}
                    </span>{' '}
                    {list.without.map((country) => country.name).join(', ')}
                  </p>
                )}
              </>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};

export default TopPointsView;
