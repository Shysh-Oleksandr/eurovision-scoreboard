'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { isNationalFinalSeason, useSeasonHintStore } from './seasonHints';
import { useSeasonUiStore } from './seasonUiStore';
import { useMakeItASeason } from './useMakeItASeason';

import { CONTEST_TYPE_NAMES } from '@/data/contestTypes';
import { SUPPORTED_YEARS } from '@/data/data';
import { toast } from '@/helpers/toast';
import { addOpenContestToSeason } from '@/seasons/seasonActions';
import { useAllMySeasons } from '@/seasons/seasonQueries';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useIsOffline } from '@/state/connectivityStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';

/**
 * A quiet line on the contest card that seasons exist (seasonHints.ts),
 * only where a fan is already halfway there:
 * - a national final opened from the library: "Picks Sweden's entry for
 *   Eurovision 2027." with Add it to <season> (one of that year without a
 *   final for that country) or Start a season with it;
 * - the coming Eurovision during the national final season, once this
 *   device has seen a contest through to its winner, until closed for that
 *   year: "It's national final season." with Make <contest> a season.
 */
const SeasonHintLine: React.FC = () => {
  const t = useTranslations('seasons');
  const lineup = useSeasonUiStore((state) => state.openedLineup);
  const contestName = useGeneralStore((state) => state.settings.contestName);
  const activeContest = useGeneralStore((state) => state.activeContest);
  const inSeason = useSeasonStore((state) => !!state.season);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const user = useAuthStore((state) => state.user);
  const offline = useIsOffline();
  const seasons = useAllMySeasons();
  const finishedShows = useSeasonHintStore((state) => state.finishedShows);
  const dismissedYear = useSeasonHintStore((state) => state.dismissedYear);
  const dismiss = useSeasonHintStore((state) => state.dismiss);
  const season = useMakeItASeason();
  const [busy, setBusy] = useState(false);

  const lineupOpen =
    !!lineup &&
    !inSeason &&
    !activeContest &&
    contestName === lineup.name &&
    SUPPORTED_YEARS.includes(lineup.year) &&
    !(user && offline);

  if (lineup && lineupOpen) {
    const ofYear = seasons.filter((s) => s.year === lineup.year);
    const target = ofYear.find((s) => {
      const country = s.countries[lineup.countryCode];

      return (
        !!country && country.selection !== 'withdrawn' && !country.contestId
      );
    });

    // A season of that year where this country can't take it: say nothing.
    if (ofYear.length > 0 && !target) return null;
    const country =
      getAllCountries().find((c) => c.code === lineup.countryCode)?.name ??
      lineup.countryCode;

    const add = async () => {
      setBusy(true);
      try {
        await addOpenContestToSeason({
          countryCode: lineup.countryCode,
          year: lineup.year,
          seasonId: target?._id,
          newSeasonName: (contest) => t('defaultName', { contest }),
        });
        useSeasonUiStore.setState({ openedLineup: null });
      } catch {
        toast.error(t('hint.addFailed'));
      } finally {
        setBusy(false);
      }
    };

    return (
      <HintLine
        text={t('hint.lineup', {
          country,
          contest: `${CONTEST_TYPE_NAMES.esc} ${lineup.year}`,
        })}
        action={
          target
            ? t('hint.addTo', { season: target.name })
            : t('hint.startWith')
        }
        busy={busy}
        onAction={() => void add()}
      />
    );
  }

  if (
    !season.canMake ||
    season.needsConnection ||
    !season.isComingEurovision ||
    !isNationalFinalSeason(new Date()) ||
    finishedShows < 1 ||
    dismissedYear === season.year
  )
    return null;

  return (
    <HintLine
      text={t('hint.season')}
      action={t('hint.makeIt', { contest: season.title })}
      busy={season.making}
      onAction={() => void season.make()}
      onDismiss={() => dismiss(season.year)}
      dismissLabel={t('hint.hide')}
    />
  );
};

const HintLine: React.FC<{
  text: string;
  action: string;
  busy: boolean;
  onAction: () => void;
  onDismiss?: () => void;
  dismissLabel?: string;
}> = ({ text, action, busy, onAction, onDismiss, dismissLabel }) => (
  <div className="mt-2 flex items-start gap-1.5">
    <p className="min-w-0 flex-1 text-[12.5px] font-semibold leading-[1.45] text-white/70 2cols:text-[13px]">
      {text}{' '}
      <button
        type="button"
        disabled={busy}
        onClick={onAction}
        className="font-bold text-accent underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60"
      >
        {action}
      </button>
    </p>
    {onDismiss && (
      <button
        type="button"
        onClick={onDismiss}
        aria-label={dismissLabel}
        title={dismissLabel}
        className="-mt-1 grid size-7 flex-none place-items-center rounded-lg text-white/50 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    )}
  </div>
);

export default SeasonHintLine;
