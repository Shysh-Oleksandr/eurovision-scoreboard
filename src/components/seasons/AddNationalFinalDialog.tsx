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
import { lineupNameWithoutYear } from '@/helpers/lineupNames';
import { toast } from '@/helpers/toast';
import {
  formatShape,
  fromOfficialLineup,
  nationalFinalFromFormat,
  officialFormatWithMadeUpEntries,
  type GenericFormat,
  type StageNamer,
} from '@/seasons/nationalFinalSetups';
import {
  addNationalFinal,
  currentContestMeta,
  seasonContestCopy,
  switchToSeasonContest,
} from '@/seasons/seasonActions';
import { seasonErrorData } from '@/seasons/seasonApi';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useCountriesStore } from '@/state/countriesStore';
import { getHostingCountryLogo } from '@/theme/hosting';
import type { LineupSummary } from '@/types/lineupLibrary';

type Start = 'official' | 'format' | 'generic' | 'scratch';

const GENERIC: GenericFormat[] = [
  'one-final',
  'semis',
  'heats',
  'second-chance',
];

const credit = (lineup: LineupSummary) =>
  lineup.contributors.find((c) => c.username)?.username;

/**
 * + National final (spec §4, mock 02 §4 variant A, one screen): the country
 * (only those of the main contest without one in this season), then where
 * to start, in this order: the library's official lineup, the official
 * format with made-up entries (last year's official lineup), a generic
 * format (revealing the four and a name field), from scratch. Create adds it
 * to the season and opens it, its tile selected.
 */
const AddNationalFinalDialog: React.FC = () => {
  const t = useTranslations('seasons.addFinal');
  const tc = useTranslations('common');
  const request = useSeasonUiStore((state) => state.addFinal);
  const season = useSeasonStore((state) => state.season);
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const ids = useId();
  const [code, setCode] = useState('');
  const [start, setStart] = useState<Start>('generic');
  const [format, setFormat] = useState<GenericFormat>('one-final');
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const year = season?.year ?? null;
  const lineups = useOfficialLineupsQuery(year, !!request);
  const lastYear = useOfficialLineupsQuery(year ? year - 1 : null, !!request);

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
  const previous = (lastYear.data ?? []).find((l) => l.countryCode === code);
  const countryName = options.find((o) => o.value === code)?.label ?? code;

  const defaultName = (next: Start) =>
    next === 'official' && official
      ? lineupNameWithoutYear(official.name)
      : next === 'format' && previous
      ? lineupNameWithoutYear(previous.name)
      : code
      ? t('defaultName', { country: countryName })
      : '';

  const pick = (next: Start) => {
    setStart(next);
    if (!nameTouched) setName(defaultName(next));
  };

  useEffect(() => {
    if (!request) return;
    setCode(request.countryCode ?? options[0]?.value ?? '');
    setNameTouched(false);
    setFormat('one-final');
    // When it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  // The library comes first when it has this country's final; otherwise the
  // generic formats are picked.
  useEffect(() => {
    pick(official ? 'official' : 'generic');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, official?._id]);

  if (!season) return null;

  const close = () => useSeasonUiStore.setState({ addFinal: null });

  const stageName: StageNamer = (kind, number) =>
    kind === 'final'
      ? t('stage.final')
      : kind === 'second-chance'
      ? t('stage.secondChance')
      : kind === 'semi'
      ? t('stage.semi', { number: number ?? 1 })
      : t('stage.heat', { number: number ?? 1 });

  const create = async () => {
    const finalName = (
      start === 'official' ? defaultName('official') : name
    ).trim();

    if (!code || !finalName) return;
    setBusy(true);
    try {
      const main = await seasonContestCopy(season.mainContestId);
      const mainMeta =
        main?.meta ??
        (useSeasonStore.getState().openContestId === season.mainContestId
          ? currentContestMeta()
          : { name: season.name, year: season.year, hostingCountryCode: code });
      const theme = {
        themeId: mainMeta.themeId,
        standardThemeId: mainMeta.standardThemeId,
      };
      const seed = Date.now().toString(36);
      const setup =
        start === 'official' && official
          ? fromOfficialLineup(await fetchOfficialLineup(official._id), theme)
          : start === 'format' && previous
          ? await officialFormatWithMadeUpEntries(
              await fetchOfficialLineup(previous._id),
              { year: season.year, seed, theme },
            )
          : await nationalFinalFromFormat({
              format: start === 'scratch' ? 'scratch' : format,
              countryCode: code,
              name: finalName,
              season,
              mainMeta,
              mainSnapshot: main?.snapshot,
              seed,
              stageName,
            });
      const id = await addNationalFinal(
        code,
        { ...setup.meta, name: finalName },
        setup.snapshot,
      );

      close();
      await switchToSeasonContest(id);
    } catch (error) {
      const data = seasonErrorData(error);

      toast.error(
        data.code === 'national_final_limit'
          ? t('limit', { limit: data.limit ?? 60 })
          : t('failed'),
      );
    } finally {
      setBusy(false);
    }
  };

  const officialHint = (lineup: LineupSummary) => {
    const by = credit(lineup);
    const count = lineup.entriesCount;
    const base = lineup.complete
      ? t('officialHint', { count })
      : t('officialSoFar', { count });

    return by ? t('officialBy', { lineup: base, user: by }) : base;
  };

  const formatHint = (f: GenericFormat) => {
    const shape = formatShape(f);

    return shape.rounds === 0
      ? t('formats.entries', { count: shape.final })
      : t('formats.shape', {
          rounds: shape.rounds,
          perRound: shape.perRound,
          final: shape.final,
        });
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
        disabled:
          !code || (start !== 'official' && !name.trim()) || lineups.isLoading,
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
          {official ? (
            <ChoiceRow
              type="radio"
              name={`${ids}-start`}
              checked={start === 'official'}
              onChange={() => pick('official')}
              title={official.name}
              hint={officialHint(official)}
            />
          ) : (
            <ChoiceRow
              type="radio"
              name={`${ids}-start`}
              checked={false}
              disabled
              onChange={() => undefined}
              title={t('library')}
              hint={
                lineups.isLoading
                  ? t('libraryLoading')
                  : lineups.isError
                  ? t('libraryOffline')
                  : t('noOfficial', { country: countryName })
              }
            />
          )}
          {previous && (
            <ChoiceRow
              type="radio"
              name={`${ids}-start`}
              checked={start === 'format'}
              onChange={() => pick('format')}
              title={t('format', {
                name: lineupNameWithoutYear(previous.name),
              })}
              hint={t('formatHint', { year: previous.year })}
            />
          )}
          <ChoiceRow
            type="radio"
            name={`${ids}-start`}
            checked={start === 'generic'}
            onChange={() => pick('generic')}
            title={t('generic')}
            hint={
              start === 'generic'
                ? t('genericPicked', { country: countryName })
                : t('genericHint')
            }
          />
          {start === 'generic' && (
            <div
              role="radiogroup"
              aria-label={t('generic')}
              className="grid grid-cols-2 gap-2 pl-4 2cols:pl-8"
            >
              {GENERIC.map((f) => (
                <ChoiceRow
                  key={f}
                  type="radio"
                  name={`${ids}-format`}
                  checked={format === f}
                  onChange={() => setFormat(f)}
                  title={t(`formats.${f}`)}
                  hint={formatHint(f)}
                  className="!min-h-[48px] !px-3 !gap-2.5 min-w-0"
                />
              ))}
            </div>
          )}
          <ChoiceRow
            type="radio"
            name={`${ids}-start`}
            checked={start === 'scratch'}
            onChange={() => pick('scratch')}
            title={t('scratch')}
            hint={t('scratchHint')}
          />
        </fieldset>
        {start !== 'official' && (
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
        )}
      </div>
    </SeasonDialog>
  );
};

export default AddNationalFinalDialog;
