'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useState } from 'react';

import SeasonDialog from './SeasonDialog';
import { useSeasonUiStore } from './seasonUiStore';

import {
  fetchOfficialLineup,
  useOfficialLineupsQuery,
} from '@/api/lineupLibrary';
import ChoiceRow from '@/components/common/ChoiceRow';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { InputField } from '@/components/common/InputField';
import { toast } from '@/helpers/toast';
import {
  fromOfficialLineup,
  madeUpOneFinal,
} from '@/seasons/nationalFinalSetups';
import {
  addNationalFinal,
  currentContestMeta,
  seasonContestCopy,
  switchToSeasonContest,
} from '@/seasons/seasonActions';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';
import { getHostingCountryLogo } from '@/theme/hosting';

type Start = 'official' | 'made-up';

/**
 * + National final (spec §4, mock 02 §4 variant A, one screen): the country
 * (only those without one in the season), then where to start. Phase 2
 * offers the library's official lineup and one final of made-up entries;
 * the other starting points and the generic formats come with issue 22.
 * Create adds it to the season and opens it, its tile selected.
 */
const AddNationalFinalDialog: React.FC = () => {
  const t = useTranslations('seasons.addFinal');
  const tc = useTranslations('common');
  const request = useSeasonUiStore((state) => state.addFinal);
  const season = useSeasonStore((state) => state.season);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const ids = useId();
  const [code, setCode] = useState('');
  const [start, setStart] = useState<Start>('made-up');
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const lineups = useOfficialLineupsQuery(season?.year ?? null, !!request);

  const options = useMemo(() => {
    if (!season) return [];
    const byCode = new Map(getAllCountries().map((c) => [c.code, c]));

    return Object.entries(season.countries)
      .filter(([, c]) => c.selection !== 'withdrawn' && !c.contestId)
      .map(([countryCode]) => {
        const country = byCode.get(countryCode);
        const { logo, isExisting } = getHostingCountryLogo(countryCode, true);

        return {
          value: countryCode,
          label: country?.name ?? countryCode,
          imageUrl: logo,
          isExisting,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [season, getAllCountries]);

  const official = (lineups.data ?? []).find((l) => l.countryCode === code);
  const countryName = options.find((o) => o.value === code)?.label ?? code;

  useEffect(() => {
    if (!request) return;
    setCode(request.countryCode ?? options[0]?.value ?? '');
    setNameTouched(false);
    // When it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  useEffect(() => {
    setStart(official ? 'official' : 'made-up');
    if (!nameTouched) {
      setName(
        official
          ? official.name
          : code
          ? t('defaultName', { country: countryName })
          : '',
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, official?._id]);

  if (!season) return null;

  const close = () => useSeasonUiStore.setState({ addFinal: null });

  const create = async () => {
    if (!code || !name.trim()) return;
    setBusy(true);
    try {
      const main = await seasonContestCopy(season.mainContestId);
      const mainMeta =
        main?.meta ??
        (useSeasonStore.getState().openContestId === season.mainContestId
          ? currentContestMeta()
          : { name: season.name, year: season.year, hostingCountryCode: code });
      const setup =
        start === 'official' && official
          ? fromOfficialLineup(await fetchOfficialLineup(official._id), {
              themeId: mainMeta.themeId,
              standardThemeId: mainMeta.standardThemeId,
            })
          : await madeUpOneFinal({
              countryCode: code,
              name: name.trim(),
              season,
              mainMeta,
              mainSnapshot: main?.snapshot,
              seed: Date.now().toString(36),
            });
      const id = await addNationalFinal(
        code,
        { ...setup.meta, name: name.trim() },
        setup.snapshot,
      );

      close();
      await switchToSeasonContest(id);
    } catch (error) {
      const data = (
        error as { response?: { data?: { code?: string; limit?: number } } }
      )?.response?.data;

      toast.error(
        data?.code === 'national_final_limit'
          ? t('limit', { limit: data.limit ?? 60 })
          : t('failed'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SeasonDialog
      isOpen={!!request}
      onClose={close}
      title={t('title')}
      subtitle={t('subtitle', { season: season.name })}
      quiet={{ label: tc('cancel'), onClick: close }}
      cta={{
        label: t('create'),
        onClick: () => void create(),
        disabled: !code || !name.trim(),
        isLoading: busy,
      }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <CustomSelect
            id={`${ids}-country`}
            label={t('country')}
            options={options}
            value={code}
            onChange={setCode}
            withIndicator
          />
          <span className="text-white/60 text-sm leading-snug">
            {t('countryHint')}
          </span>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-white font-medium">
            {t('startFrom')}
          </legend>
          {official && (
            <ChoiceRow
              type="radio"
              name={`${ids}-start`}
              checked={start === 'official'}
              onChange={() => setStart('official')}
              title={t('official', { name: official.name })}
              hint={t('officialHint', { count: official.entriesCount })}
            />
          )}
          <ChoiceRow
            type="radio"
            name={`${ids}-start`}
            checked={start === 'made-up'}
            onChange={() => setStart('made-up')}
            title={t('madeUp')}
            hint={t('madeUpHint', { country: countryName })}
          />
        </fieldset>
        <InputField
          id={`${ids}-name`}
          label={t('name')}
          inputProps={{
            value: name,
            maxLength: 120,
            onChange: (e) => {
              setName(e.target.value);
              setNameTouched(true);
            },
          }}
        />
      </div>
    </SeasonDialog>
  );
};

export default AddNationalFinalDialog;
