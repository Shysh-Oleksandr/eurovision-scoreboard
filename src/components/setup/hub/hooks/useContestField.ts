import { useTranslations } from 'next-intl';
import { useCallback, useMemo } from 'react';

import {
  NATIONAL_FINAL_PREFIX,
  PickerItem,
  SEASON_PREFIX,
} from '../picker/pickerItems';

import { api } from '@/api/client';
import { useQuickSelectContestsQuery } from '@/api/quickSelect';
import { Option } from '@/components/common/customSelect/CustomSelect';
import { useOpenOfficialLineup } from '@/components/lineupLibrary/useOpenOfficialLineup';
import { Year } from '@/config';
import {
  CONTEST_TYPE_NAMES,
  ContestType,
  getContestKey,
  isEditionNameAndYear,
  parseContestKey,
} from '@/data/contestTypes';
import { ALL_COUNTRIES } from '@/data/countries/common-countries';
import {
  ASIA_YEAR_OPTIONS,
  DEFAULT_HOSTING_COUNTRY_CODE,
  ESC_YEAR_OPTIONS,
  JESC_YEAR_OPTIONS,
} from '@/data/data';
import { getPickerLogo, isStillTheEdition } from '@/editionLogos/editionLogos';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { leaveSeason, openSeasonById } from '@/seasons/seasonActions';
import { useSeasonPickerItems } from '@/seasons/seasonQueries';
import { isSeasonOpen, useSeasonStore } from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';
import { useAuthStore } from '@/state/useAuthStore';
import {
  contestHostCountry,
  getHostingCountryByYear,
  getHostingCountryLogo,
  getHostingLogoByCountryCode,
} from '@/theme/hosting';
import { applyThemeForContestYear } from '@/theme/syncThemeToContest';
import { Contest } from '@/types/contest';
import { ContestSnapshot } from '@/types/contestSnapshot';

const SERIES_OPTIONS: [ContestType, Option[]][] = [
  ['esc', ESC_YEAR_OPTIONS],
  ['jesc', JESC_YEAR_OPTIONS],
  ['asia', ASIA_YEAR_OPTIONS],
];

const HOST_NAMES = new Map(
  ALL_COUNTRIES.map((country) => [country.code, country.name]),
);

/**
 * Every official edition as a picker item, with the white 2026 hearts and
 * the editions' own logos when those settings are on.
 */
export const buildEditions = (
  shouldUse2026WhiteHeartFlags: boolean,
  showEditionLogos: boolean,
): PickerItem[] =>
  SERIES_OPTIONS.flatMap(([series, options]) =>
    options.map((option) => {
      const { year } = parseContestKey(option.value);
      const { code } = getHostingCountryByYear(year as Year, series);

      return {
        value: option.value,
        series,
        year: Number(year),
        name: `${CONTEST_TYPE_NAMES[series]} ${year}`,
        host: HOST_NAMES.get(code),
        imageUrl:
          (shouldUse2026WhiteHeartFlags &&
            getHostingLogoByCountryCode(code, true)) ||
          option.imageUrl,
        isHeart: true,
        logo: showEditionLogos ? getPickerLogo(series, Number(year)) : null,
      };
    }),
  );

/** Picker items, value and handlers of the header "Contest" combo (year / saved contest / GF-only). */
export const useContestField = () => {
  const t = useTranslations();
  const user = useAuthStore((state) => state.user);
  const year = useGeneralStore((state) => state.year);
  const isGfOnly = useGeneralStore((state) => state.isGfOnly);
  const contestType = useGeneralStore((state) => state.settings.contestType);
  const contestName = useGeneralStore((state) => state.settings.contestName);
  const contestYear = useGeneralStore((state) => state.settings.contestYear);
  const activeContest = useGeneralStore((state) => state.activeContest);
  const setYear = useGeneralStore((state) => state.setYear);
  const setIsGfOnly = useGeneralStore((state) => state.setIsGfOnly);
  const setSettings = useGeneralStore((state) => state.setSettings);
  const getHostingCountry = useGeneralStore((state) => state.getHostingCountry);
  const hostingCountryCode = useGeneralStore(
    (state) => state.settings.hostingCountryCode,
  );
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const showEditionLogos = useGeneralStore(
    (state) => state.settings.showEditionLogos,
  );
  // The boolean only: the board updates `eventStages` on every vote, and the
  // header (kept mounted while the setup is closed) shouldn't follow along.
  const hasEventStages = useScoreboardStore(
    (state) => state.eventStages.length > 0,
  );
  const setEventStages = useScoreboardStore((state) => state.setEventStages);
  const { confirm } = useConfirmation();
  const openLineup = useOpenOfficialLineup();
  const { data: quickSelectContestsData } = useQuickSelectContestsQuery(!!user);
  const seasonItems = useSeasonPickerItems();
  const inSeason = useSeasonStore((state) => !!state.season);
  const seasonId = useSeasonStore((state) => state.season?._id ?? null);
  const customCountries = useCountriesStore((state) => state.customCountries);

  const handleYearChange = useCallback(
    async (
      newValue: string,
      shouldToggleGfOnly = false,
      /** Once an edition is in (not when the fan keeps their show). */
      onApplied?: () => void,
    ) => {
      if (activeContest && newValue === activeContest._id) return;

      // A season from the quick select: back where it was left.
      if (newValue.startsWith(SEASON_PREFIX)) {
        openSeasonById(newValue.slice(SEASON_PREFIX.length)).catch(() =>
          toast.error(t('widgets.contests.failedToLoadContest')),
        );

        return;
      }

      // Anything else leaves the open season, saved: its show isn't lost.
      const leftSeason = isSeasonOpen();

      if (leftSeason) await leaveSeason();

      // Changing the contest clears a show's stages: ask first.
      const afterConfirm = (proceed: () => void) => {
        if (!hasEventStages || leftSeason) {
          proceed();

          return;
        }
        confirm({
          key: 'change-contest-year',
          title: t('settings.confirmations.changeContest'),
          description: t('settings.confirmations.changeContestDescription'),
          confirmText: t('settings.confirmations.changeContestYear'),
          onConfirm: proceed,
        });
      };

      // A national final from the lineup library: a new contest of its own.
      if (newValue.startsWith(NATIONAL_FINAL_PREFIX)) {
        openLineup(newValue.slice(NATIONAL_FINAL_PREFIX.length));

        return;
      }

      if (newValue.length > 16) {
        try {
          const { data: contest } = await api.get(`/contests/${newValue}`);
          const { data: snapshot } = await api.get(
            `/contests/${newValue}/snapshot`,
          );

          useGeneralStore.getState().setContestToLoad({
            contest: contest as Contest,
            snapshot: snapshot as ContestSnapshot,
          });
        } catch (e: any) {
          toast.error(
            e?.response?.data?.message ||
              t('widgets.contests.failedToLoadContest'),
          );
        }

        return;
      }

      const { year: newYear, contestType: nextContestType } =
        parseContestKey(newValue);

      const apply = () => {
        if (shouldToggleGfOnly) {
          setIsGfOnly(!isGfOnly);
        }
        setSettings({
          contestName: CONTEST_TYPE_NAMES[nextContestType],
          contestType: nextContestType,
        });
        setYear(newYear as Year);
        applyThemeForContestYear();
      };

      afterConfirm(() => {
        apply();
        if (hasEventStages) setEventStages([]);
        onApplied?.();
      });
    },
    [
      activeContest,
      confirm,
      openLineup,
      hasEventStages,
      isGfOnly,
      setEventStages,
      setIsGfOnly,
      setSettings,
      setYear,
      t,
    ],
  );

  const handleGfOnlyChange = useCallback(() => {
    confirm({
      key: 'grand-final-only-change',
      title: t(
        isGfOnly
          ? 'setup.eventSetupModal.confirmNotGFOnlyTitle'
          : 'setup.eventSetupModal.confirmGFOnlyTitle',
      ),
      description: t(
        isGfOnly
          ? 'setup.eventSetupModal.confirmNotGFOnlyDescription'
          : 'setup.eventSetupModal.confirmGFOnlyDescription',
      ),
      confirmText: t('common.continue'),
      onConfirm: () => {
        handleYearChange(getContestKey(year, contestType), true);
      },
    });
  }, [confirm, contestType, handleYearChange, isGfOnly, t, year]);

  const editions = useMemo(
    () => buildEditions(shouldUse2026WhiteHeartFlags, showEditionLogos),
    [shouldUse2026WhiteHeartFlags, showEditionLogos],
  );

  // The account's quick select, the loaded contest included (marked there),
  // then the fan's seasons.
  const pinned = useMemo<PickerItem[]>(
    () => [
      ...(quickSelectContestsData ?? []).map((contest) => {
        const { logo, isExisting } = getHostingCountryLogo(
          contestHostCountry(contest, customCountries),
          true,
          shouldUse2026WhiteHeartFlags,
        );

        return {
          value: contest._id,
          name: `${contest.name} ${contest.year || ''}`.trim(),
          imageUrl: logo,
          isHeart: isExisting,
        };
      }),
      ...seasonItems,
    ],
    [
      quickSelectContestsData,
      customCountries,
      shouldUse2026WhiteHeartFlags,
      seasonItems,
    ],
  );

  // A contest of the user's own that isn't saved yet: Next year's (a year
  // and host of its own on this edition's line-up data), or an edition
  // renamed or given another year. The combo shows it as the contest card
  // does, not as the edition it started from.
  const ownName = contestName.trim();
  const ownYear = contestYear.trim();
  const isOwnContest =
    !activeContest &&
    !isEditionNameAndYear({ year, contestType, contestName, contestYear });

  const hasEditionHost = isStillTheEdition({
    year,
    contestType,
    contestName,
    contestYear,
    hostCode: hostingCountryCode || DEFAULT_HOSTING_COUNTRY_CODE,
  });

  const contestValue = activeContest
    ? activeContest._id
    : isOwnContest
    ? // Matches no edition, so picking the edition it came from starts it
      // afresh.
      ''
    : getContestKey(year, contestType);

  // What the combo shows: the loaded saved contest, the user's own unsaved
  // one, else the edition.
  const current = useMemo<PickerItem | undefined>(() => {
    if (!activeContest && !isOwnContest) {
      const edition = editions.find((item) => item.value === contestValue);

      // Another host: its heart again, as on the scoreboard.
      return edition && !hasEditionHost ? { ...edition, logo: null } : edition;
    }

    const { logo, isExisting } = getHostingCountryLogo(
      getHostingCountry(),
      true,
      shouldUse2026WhiteHeartFlags,
    );

    return {
      value: activeContest?._id ?? '',
      name: activeContest
        ? activeContest.name
        : [ownName || CONTEST_TYPE_NAMES[contestType], ownYear]
            .filter(Boolean)
            .join(' '),
      imageUrl: logo,
      isHeart: isExisting,
    };
    // `hostingCountryCode` re-runs it: `getHostingCountry` reads it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeContest,
    isOwnContest,
    hasEditionHost,
    ownName,
    ownYear,
    contestType,
    contestValue,
    editions,
    getHostingCountry,
    hostingCountryCode,
    shouldUse2026WhiteHeartFlags,
  ]);

  return {
    editions,
    pinned,
    current,
    // While a season is open, its quick select row is the current pick (the
    // picker opens on Quick select with it ringed), not the edition.
    contestValue: seasonId ? `${SEASON_PREFIX}${seasonId}` : contestValue,
    handleYearChange,
    handleGfOnlyChange,
    isGfOnly,
    activeContest,
    isOwnContest,
    contestType,
    inSeason,
  };
};
