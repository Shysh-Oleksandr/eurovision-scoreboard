'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useState } from 'react';

import Image from 'next/image';

import SeasonDialog from './SeasonDialog';
import { useSeasonUiStore } from './seasonUiStore';

import {
  fetchOfficialLineup,
  useOfficialLineupsQuery,
} from '@/api/lineupLibrary';
import Button from '@/components/common/Button';
import ChoiceRow from '@/components/common/ChoiceRow';
import {
  Field,
  INPUT_CLASS,
} from '@/components/setup/widgets-section/contests/dialogFields';
import LibrarySearchField from '@/components/setup/widgets-section/library/LibrarySearchField';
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
import { useGeneralStore } from '@/state/generalStore';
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

/** A country's heart in the + National final grid. */
const CountryMark: React.FC<{
  option: { imageUrl: string; isExisting: boolean };
}> = ({ option }) => (
  <Image
    src={option.imageUrl}
    alt=""
    width={28}
    height={28}
    unoptimized
    className={`flex-none ${
      option.isExisting ? 'size-7' : 'w-7 h-[21px] rounded-sm object-cover'
    }`}
  />
);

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
  const [query, setQuery] = useState('');
  // The grid shows until a country is picked; then that country's row with
  // Change, and where to start.
  const [choosing, setChoosing] = useState(true);
  const white2026 = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const year = season?.year ?? null;
  const lineups = useOfficialLineupsQuery(year, !!request);
  const lastYear = useOfficialLineupsQuery(year ? year - 1 : null, !!request);

  // Countries with an official lineup in the library first, then A to Z.
  const withLineup = useMemo(
    () => new Set((lineups.data ?? []).map((l) => l.countryCode)),
    [lineups.data],
  );
  const options = useMemo(() => {
    if (!season) return [];
    const byCode = new Map(getAllCountries().map((c) => [c.code, c]));

    return Object.entries(season.countries)
      .filter(([, c]) => c.selection !== 'withdrawn' && !c.contestId)
      .map(([countryCode]) => {
        const country = byCode.get(countryCode);
        const { logo, isExisting } = getHostingCountryLogo(
          countryCode,
          true,
          white2026,
        );

        return {
          value: countryCode,
          label: country?.name ?? countryCode,
          imageUrl: logo,
          isExisting,
          hasLineup: withLineup.has(countryCode),
        };
      })
      .sort(
        (a, b) =>
          Number(b.hasLineup) - Number(a.hasLineup) ||
          a.label.localeCompare(b.label),
      );
  }, [season, getAllCountries, white2026, withLineup]);
  const shownOptions = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();

    return q
      ? options.filter((o) => o.label.toLocaleLowerCase().includes(q))
      : options;
  }, [options, query]);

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
    // Nothing is picked for the fan unless they came from a country's row.
    setCode(request.countryCode ?? '');
    setChoosing(!request.countryCode);
    setQuery('');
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

  // In words: "2 semis of 8, then a final of 10".
  const formatHint = (f: GenericFormat) => {
    const shape = formatShape(f);

    return t(`formats.hint.${f}`, {
      stages: shape.stages,
      each: shape.each,
      final: shape.final,
    });
  };
  const picked = options.find((o) => o.value === code);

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
          !code ||
          choosing ||
          (start !== 'official' && !name.trim()) ||
          lineups.isLoading,
        isLoading: busy,
      }}
    >
      <div className="flex flex-col gap-4">
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 text-[13px] font-bold text-white/75">
            {t('country')}
          </legend>
          {picked && !choosing ? (
            <div className="flex min-h-[52px] items-center gap-3 rounded-xl border border-[var(--hair)] bg-white/[.06] py-1.5 pl-3 pr-1.5">
              <CountryMark option={picked} />
              <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold tracking-[-.01em]">
                {picked.label}
              </span>
              <Button
                variant="surface"
                size="md"
                className="!h-9 px-3 dp-act--quiet flex-none"
                onClick={() => setChoosing(true)}
              >
                {t('change')}
              </Button>
            </div>
          ) : (
            <>
              {options.length > 8 && (
                // A row of its own: the field grows sideways, not down.
                <div className="flex">
                  <LibrarySearchField
                    value={query}
                    onChange={setQuery}
                    placeholder={t('searchCountries')}
                  />
                </div>
              )}
              <div
                role="radiogroup"
                aria-label={t('country')}
                className="grid max-h-[232px] grid-cols-2 gap-1 overflow-y-auto overscroll-contain p-0.5 narrow-scrollbar"
              >
                {shownOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={option.value === code}
                    onClick={() => {
                      setCode(option.value);
                      setChoosing(false);
                    }}
                    className={`dp-pick-row flex min-h-11 min-w-0 items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                      option.value === code ? 'is-on' : ''
                    }`}
                  >
                    <CountryMark option={option} />
                    <span className="flex min-w-0 flex-col gap-[2px] leading-tight">
                      <span className="truncate text-[14px] font-extrabold tracking-[-.01em]">
                        {option.label}
                      </span>
                      {option.hasLineup && (
                        <span className="truncate text-[12px] font-semibold text-white/60">
                          {t('hasLineup')}
                        </span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
              {shownOptions.length === 0 && (
                <p className="px-1 text-[13px] font-semibold text-white/70">
                  {t('noCountryMatch')}
                </p>
              )}
              <span className="px-1 text-[12.5px] font-semibold leading-snug text-white/60">
                {t('countryHint')}
              </span>
            </>
          )}
        </fieldset>
        {picked && !choosing && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-bold text-white/75">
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
              // No dead row: one quiet line says what the library has.
              <p className="-mt-1 mb-0.5 px-1 text-[12.5px] font-semibold leading-snug text-white/60">
                {lineups.isLoading
                  ? t('libraryLoading')
                  : lineups.isError
                  ? t('libraryOffline')
                  : t('noOfficial', { country: countryName })}
              </p>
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
        )}
        {picked && !choosing && start !== 'official' && (
          <Field label={t('name')} htmlFor={`${ids}-name`}>
            <input
              id={`${ids}-name`}
              className={INPUT_CLASS}
              value={name}
              maxLength={120}
              autoComplete="off"
              onChange={(e) => {
                setName(e.target.value);
                setNameTouched(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && name.trim()) void create();
              }}
            />
          </Field>
        )}
      </div>
    </SeasonDialog>
  );
};

export default AddNationalFinalDialog;
