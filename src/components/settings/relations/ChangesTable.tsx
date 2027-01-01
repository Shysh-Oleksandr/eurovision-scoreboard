import React, { useState } from 'react';

import AffinityButton from './AffinityButton';
import { affinityOf, changedVotes, Direction } from './model';
import PairEditor from './PairEditor';
import { useRelations } from './RelationsContext';
import { useAffinityWords } from './useAffinityWords';

import Button from '@/components/common/Button';
import StatsFlag from '@/components/simulation/finalStats/StatsFlag';

const keyOf = ({ from, to }: Direction) => `${from}|${to}`;
/** Some fans changed a thousand. */
const PAGE = 60;

interface ChangesTableProps {
  onClose: () => void;
}

/** Every vote the fan changed, in any country: what it is and what it was. */
const ChangesTable: React.FC<ChangesTableProps> = ({ onClose }) => {
  const { diaspora, now, base, countryOf, flags, setVote } = useRelations();
  const { t, describe } = useAffinityWords();
  // The list as it was opened: a vote put back stays until the next visit.
  const [votes] = useState(() => changedVotes(diaspora.overrides, base));
  const [shown, setShown] = useState(PAGE);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const value = ({ from, to }: Direction) => affinityOf(now, from, to);
  const was = ({ from, to }: Direction) => affinityOf(base, from, to);

  return (
    <>
      <div className="dp-rel-top">
        <div className="flex items-center justify-between gap-3 pb-2.5">
          <p className="text-[13px] font-semibold leading-[1.45] text-white/80">
            {t('changesIntro')}
          </p>
          <Button size="sm" className="flex-none" onClick={onClose}>
            {t('allCountries')}
          </Button>
        </div>
        <div aria-hidden="true" className="dp-rel-grid dp-rel-head">
          <span>{t('whoGives')}</span>
          <span>{t('isNow')}</span>
          <span>{t('was')}</span>
        </div>
      </div>
      <div role="table" aria-label={t('changesIntro')}>
        {votes.slice(0, shown).map(({ from, to }) => {
          const vote = { from, to };
          const isOpen = openKey === keyOf(vote);

          return (
            <div key={keyOf(vote)} role="rowgroup">
              <div role="row" className="dp-rel-grid dp-rel-row">
                <div role="rowheader" className="dp-rel-name is-pair">
                  <span className="flex flex-none gap-1.5">
                    <StatsFlag
                      country={countryOf(from)}
                      settings={flags}
                      size="sm"
                    />
                    <StatsFlag
                      country={countryOf(to)}
                      settings={flags}
                      size="sm"
                    />
                  </span>
                  <span>
                    {t('gives', {
                      from: countryOf(from).name,
                      to: countryOf(to).name,
                    })}
                  </span>
                </div>
                <div role="cell" className="min-w-0">
                  <AffinityButton
                    {...vote}
                    value={value(vote)}
                    isChanged={value(vote) !== was(vote)}
                    isOpen={isOpen}
                    onPress={() => setOpenKey(isOpen ? null : keyOf(vote))}
                  />
                </div>
                <div
                  role="cell"
                  className="min-w-0 pl-2.5 text-[13px] font-semibold leading-[1.3] text-white/75"
                >
                  {describe(was(vote))}
                </div>
              </div>
              {isOpen && (
                <div role="row">
                  <div role="cell">
                    <PairEditor
                      a={from}
                      b={to}
                      valueOf={value}
                      defaultOf={was}
                      onSet={setVote}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {shown < votes.length && (
        <Button className="mt-3" onClick={() => setShown(shown + PAGE)}>
          {t('showMore', { count: Math.min(PAGE, votes.length - shown) })}
        </Button>
      )}
    </>
  );
};

export default ChangesTable;
