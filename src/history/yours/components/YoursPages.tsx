'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { useLeaveHistory } from '../../components/historyMode';
import SeriesTabs from '../../components/SeriesTabs';
import type { YoursPage } from '../../route';
import { useYoursState, useYoursText, YoursContext } from '../yoursContext';

import YoursContest from './YoursContest';
import YoursCountries from './YoursCountries';
import YoursCountry from './YoursCountry';
import YoursFront from './YoursFront';
import YoursRecords from './YoursRecords';

import SignInButtons from '@/components/common/SignInButtons';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { useCountriesStore } from '@/state/countriesStore';

/**
 * History's third place, the fan's own finished contests (docs/history.md
 * §13): private, worked out on the device from one request.
 */
const YoursPages: React.FC<{
  route: YoursPage;
  query: string;
  onQuery: (query: string) => void;
}> = ({ route, query, onQuery }) => {
  const state = useYoursState();

  if (state.status !== 'ready') {
    return (
      <>
        <div className="flex">
          <SeriesTabs value="yours" />
        </div>
        {state.status === 'waiting' ? (
          <QueryNotice view={state.view} onRetry={state.retry} />
        ) : (
          <NothingYet signedOut={state.status === 'signedOut'} />
        )}
      </>
    );
  }

  return (
    <YoursContext.Provider value={state.yours}>
      {route.page === 'front' && <YoursFront query={query} onQuery={onQuery} />}
      {route.page === 'countries' && <YoursCountries />}
      {route.page === 'records' && <YoursRecords />}
      {route.page === 'country' && (
        <YoursCountry key={route.code} code={route.code} />
      )}
      {route.page === 'contest' && (
        <YoursContest id={route.id} entry={route.entry} />
      )}
    </YoursContext.Provider>
  );
};

/** No finished contests, or no account: what goes here and the way to it. */
const NothingYet: React.FC<{ signedOut: boolean }> = ({ signedOut }) => {
  const t = useYoursText();
  const th = useTranslations('widgets');
  const leave = useLeaveHistory();
  const openSetup = useCountriesStore((state) => state.setEventSetupModalOpen);

  return (
    <section
      className="mt-6 max-w-[460px]"
      aria-label={signedOut ? undefined : th('contests.title')}
    >
      <h2 className="text-[22px] font-extrabold leading-[1.15] tracking-[-0.025em] 2cols:text-[28px]">
        {t('empty.title')}
      </h2>
      <p className="mb-5 mt-2 text-[14px] font-semibold leading-[1.55] text-white/70">
        {t(signedOut ? 'empty.signIn' : 'empty.none')}
      </p>
      {signedOut ? (
        <div className="max-w-[300px]">
          <SignInButtons fill />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            leave();
            openSetup(true);
          }}
          className="dp-cta inline-flex h-11 w-full items-center justify-center rounded-xl px-5 text-[13px] font-extrabold uppercase leading-none tracking-[0.01em] 2cols:w-auto"
        >
          {t('empty.start')}
        </button>
      )}
    </section>
  );
};

export default YoursPages;
