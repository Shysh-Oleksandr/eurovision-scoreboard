import React, { useEffect, useMemo, useState } from 'react';

import AffinityButton from './AffinityButton';
import CountrySelect from './CountrySelect';
import { affinityOf, Direction, relatedCodes } from './model';
import PairEditor from './PairEditor';
import { useRelations } from './RelationsContext';
import { useAffinityWords } from './useAffinityWords';

import StatsFlag from '@/components/simulation/finalStats/StatsFlag';

interface CountryTableProps {
  code: string;
  onCodeChange: (code: string) => void;
  /** Changes when the sets do: the list takes its order again. */
  orderKey: string;
}

/**
 * A country's friends and rivals: what it gives each and what it gets, side
 * by side. The order is worked out when the country or the sets change, so a
 * row stays where it is while its value moves (or becomes nothing).
 */
const CountryTable: React.FC<CountryTableProps> = ({
  code,
  onCodeChange,
  orderKey,
}) => {
  const {
    now,
    base,
    contest,
    countryOf,
    entries,
    flags,
    isInContest,
    setVote,
  } = useRelations();
  const { t } = useAffinityWords();
  const nameOf = (c: string) => countryOf(c).name;
  const [order, setOrder] = useState(() => relatedCodes(now, code, nameOf));
  const [openCode, setOpenCode] = useState<string | null>(null);
  const name = nameOf(code);

  useEffect(() => {
    setOrder(relatedCodes(now, code, nameOf));
    setOpenCode(null);
    // A snapshot: values changed in the table don't re-sort it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, orderKey]);

  const taken = useMemo(() => [code, ...order], [code, order]);
  const hasContest = entries.length > 0;
  const here = hasContest ? order.filter(isInContest) : order;
  const away = hasContest ? order.filter((c) => !isInContest(c)) : [];

  const add = (added: string) => {
    setOrder([added, ...order]);
    setOpenCode(added);
  };

  const value = ({ from, to }: Direction) => affinityOf(now, from, to);
  const was = ({ from, to }: Direction) => affinityOf(base, from, to);

  const row = (other: string) => {
    const isOpen = openCode === other;
    const toggle = () => setOpenCode(isOpen ? null : other);

    return (
      <div key={other} role="rowgroup">
        <div role="row" className="dp-rel-grid dp-rel-row">
          <div role="rowheader" className="min-w-0">
            <button
              type="button"
              onClick={() => onCodeChange(other)}
              title={t('show', { country: nameOf(other) })}
              className="dp-rel-name"
            >
              <StatsFlag country={countryOf(other)} settings={flags} />
              <span>{nameOf(other)}</span>
            </button>
          </div>
          {[
            { from: code, to: other },
            { from: other, to: code },
          ].map((direction) => (
            <div key={direction.from} role="cell" className="min-w-0">
              <AffinityButton
                {...direction}
                value={value(direction)}
                isChanged={value(direction) !== was(direction)}
                isOpen={isOpen}
                onPress={toggle}
              />
            </div>
          ))}
        </div>
        {isOpen && (
          <div role="row">
            <div role="cell">
              <PairEditor
                a={code}
                b={other}
                valueOf={value}
                defaultOf={was}
                onSet={setVote}
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="dp-rel-top">
        <div className="dp-rel-pickers">
          <CountrySelect
            label={t('country')}
            value={code}
            onPick={onCodeChange}
          />
          <CountrySelect label={t('add')} onPick={add} without={taken} />
        </div>
        {order.length > 0 && (
          <div aria-hidden="true" className="dp-rel-grid dp-rel-head">
            <span>{t('friendsAndRivals')}</span>
            <span>{t('itGives')}</span>
            <span>{t('theyGive')}</span>
          </div>
        )}
      </div>
      {order.length === 0 ? (
        <p className="py-7 text-[14px] font-semibold leading-[1.5] text-white/80">
          {t('nobody', { country: name })}
        </p>
      ) : (
        <div role="table" aria-label={`${name}: ${t('friendsAndRivals')}`}>
          <div role="row" className="sr-only">
            <span role="columnheader">{t('country')}</span>
            <span role="columnheader">{t('itGives')}</span>
            <span role="columnheader">{t('theyGive')}</span>
          </div>
          {here.map(row)}
          {away.length > 0 && (
            <>
              <h3 className="dp-rel-group">{t('notIn', { contest })}</h3>
              {away.map(row)}
            </>
          )}
        </div>
      )}
    </>
  );
};

export default CountryTable;
