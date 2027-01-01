import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import AffinityButton from './AffinityButton';
import {
  affinityOf,
  blocValue,
  Direction,
  keepsPair,
  ShownBloc,
  withBlocPair,
} from './model';
import PairEditor from './PairEditor';
import { useRelations } from './RelationsContext';

import StatsFlag from '@/components/simulation/finalStats/StatsFlag';
import {
  getChosenShortCodes,
  getShortCodes,
} from '@/data/countries/shortCodes';
import { useGeneralStore } from '@/state/generalStore';

/** More countries than this aren't a grid any more (a fan has 65 in one). */
const MAX_MEMBERS = 24;

/**
 * A bloc's votes for each other, as the voting grid fans know: rows give,
 * columns get. Shows what counts in a vote, whichever set it comes from; of
 * a bloc that's off, its own values.
 */
const BlocGrid: React.FC<{ bloc: ShownBloc }> = ({ bloc }) => {
  const t = useTranslations('settings.relations');
  const { diaspora, now, base, countryOf, flags, setVote } = useRelations();
  const updateBloc = useGeneralStore((s) => s.updateDiasporaCustomGroup);
  const [open, setOpen] = useState<Direction | null>(null);
  const { members, isOn, own } = bloc;
  const codes = useMemo(() => {
    const countries = members.map(countryOf);

    return getShortCodes(countries, getChosenShortCodes(countries));
  }, [members, countryOf]);

  const value = ({ from, to }: Direction) =>
    isOn ? affinityOf(now, from, to) : blocValue(bloc, { from, to });
  const defaultOf = (direction: Direction) =>
    own && keepsPair(bloc, direction, diaspora)
      ? own.base
      : affinityOf(base, direction.from, direction.to);
  const set = (direction: Direction, next: number) => {
    const { settings } = useGeneralStore.getState();
    const current = (settings.diaspora.customGroups ?? []).find(
      (g) => g.id === bloc.id,
    );

    if (current && keepsPair(bloc, direction, settings.diaspora)) {
      updateBloc(current.id, { pairs: withBlocPair(current, direction, next) });
    } else {
      setVote(direction, next);
    }
  };

  if (members.length > MAX_MEMBERS) {
    return <p className="dp-rel-note pb-4">{t('tooMany')}</p>;
  }

  return (
    <div className="pb-4">
      <p className="dp-rel-note pb-2.5">{t(isOn ? 'gridHint' : 'gridOff')}</p>
      <div className="dp-rel-gridbox narrow-scrollbar">
        <div
          role="table"
          aria-label={t('gridHint')}
          className="dp-rel-matrix"
          style={{ '--members': members.length } as React.CSSProperties}
        >
          <div role="row" className="contents">
            <span role="cell" />
            {members.map((code) => (
              <span
                key={code}
                role="columnheader"
                title={countryOf(code).name}
                className="grid h-[32px] place-items-center"
              >
                <StatsFlag country={countryOf(code)} settings={flags} />
                <span className="sr-only">{countryOf(code).name}</span>
              </span>
            ))}
          </div>
          {members.map((from) => (
            <div key={from} role="row" className="contents">
              <span
                role="rowheader"
                title={countryOf(from).name}
                className="dp-rel-matrix-name"
              >
                <StatsFlag country={countryOf(from)} settings={flags} />
                <span className="dp-rel-long truncate">
                  {countryOf(from).name}
                </span>
                <span aria-hidden="true" className="dp-rel-short">
                  {codes[from]}
                </span>
              </span>
              {members.map((to) => {
                if (from === to) return <span key={to} role="cell" />;
                const direction = { from, to };
                const isOpen =
                  (open?.from === from && open.to === to) ||
                  (open?.from === to && open.to === from);

                return (
                  <span key={to} role="cell">
                    <AffinityButton
                      {...direction}
                      compact
                      disabled={!isOn}
                      value={value(direction)}
                      isChanged={
                        isOn && value(direction) !== defaultOf(direction)
                      }
                      isOpen={isOn && isOpen}
                      onPress={() => setOpen(isOpen ? null : direction)}
                    />
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {isOn &&
        open &&
        members.includes(open.from) &&
        members.includes(open.to) && (
          <PairEditor
            key={`${open.from}|${open.to}`}
            a={open.from}
            b={open.to}
            valueOf={value}
            defaultOf={defaultOf}
            onSet={set}
          />
        )}
    </div>
  );
};

export default BlocGrid;
