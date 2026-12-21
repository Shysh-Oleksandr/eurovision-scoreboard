'use client';
import { Send } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useMemo, useState } from 'react';

import { useQuery } from '@tanstack/react-query';

import { closeSuggestLineup, SuggestLineupRequest } from './suggestLineupStore';

import { api } from '@/api/client';
import {
  lineupErrorCode,
  suggestionErrorKey,
  useLineupMatchesQuery,
  useSuggestLineupMutation,
} from '@/api/lineupLibrary';
import { queryKeys } from '@/api/queryKeys';
import ChoiceRow from '@/components/common/ChoiceRow';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import Modal from '@/components/common/Modal/Modal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
import EntryRowPreview from '@/components/setup/custom-entry/EntryRowPreview';
import {
  Field,
  hostingOptionImageClassName,
  INPUT_CLASS,
  useHostingCountryOptions,
} from '@/components/setup/widgets-section/contests/dialogFields';
import { RestOfWorld } from '@/data/countries';
import { getFlagPath } from '@/helpers/getFlagPath';
import { lineupNameWithoutYear } from '@/helpers/lineupNames';
import { toast } from '@/helpers/toast';
import { useIsOffline } from '@/state/connectivityStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useAuthStore } from '@/state/useAuthStore';
import {
  getHostingLogoByCountryCode,
  isCustomEntryCode,
} from '@/theme/hosting';
import type { ContestSnapshot } from '@/types/contestSnapshot';

const PREVIEW_ROWS = 4;

type PreviewRow = { code: string; name: string; flag?: string; song?: string };

/** The first stage's entries, as fans will see them, and the totals. */
const usePreview = (contestId: string) => {
  const getAllCountries = useCountriesStore((state) => state.getAllCountries);
  const { data: snapshot } = useQuery<ContestSnapshot>({
    queryKey: queryKeys.user.contestSnapshot(contestId),
    queryFn: async () => {
      const { data } = await api.get(`/contests/${contestId}/snapshot`);

      return data as ContestSnapshot;
    },
    staleTime: 60_000,
  });

  return useMemo(() => {
    if (!snapshot) return null;

    const byCode = new Map<string, { name: string; flag?: string }>(
      getAllCountries(false).map((c) => [c.code, c]),
    );

    snapshot.customEntriesUsed?.forEach((e) => byCode.set(e.code, e));

    const stages = [...snapshot.setup.stages].sort((a, b) => a.order - b.order);
    const first = stages.find((s) => s.participants.length > 0);
    const allCodes = new Set(stages.flatMap((s) => s.participants));
    const songs = snapshot.setup.entrySongs ?? {};
    const rows: PreviewRow[] = (first?.participants ?? [])
      .slice(0, PREVIEW_ROWS)
      .map((code) => {
        const entry = byCode.get(code);
        const song = songs[code];

        return {
          code,
          name: entry?.name ?? code,
          flag: entry?.flag,
          song: song?.song,
        };
      });

    return {
      stageName: first?.name ?? '',
      rows,
      more: Math.max(0, allCodes.size - rows.length),
      stages: stages.length,
      entries: allCodes.size,
    };
  }, [snapshot, getAllCountries]);
};

/**
 * "Suggest as the real lineup" (seasons spec §6, ADR 0003): a fan offers a
 * saved contest of their own as a real national final's lineup. If the
 * admin picks it, a copy of its entries, stages and voters (never the votes)
 * becomes the official lineup, credited to them. Works from private
 * contests too: nothing about the contest changes.
 */
const SuggestLineupModal = ({ request }: { request: SuggestLineupRequest }) => {
  const t = useTranslations('lineupLibrary.suggest');
  const tCommon = useTranslations('common');
  const tOffline = useTranslations('offline');
  const ids = useId();
  const user = useAuthStore((state) => state.user);
  const offline = useIsOffline();
  const preview = usePreview(request.contestId);
  const hostOptions = useHostingCountryOptions();
  const countryOptions = useMemo(
    // Real countries only: never a fan's own or the Rest of the World.
    () =>
      hostOptions.options.filter(
        (o) => !isCustomEntryCode(o.value) && o.value !== RestOfWorld.code,
      ),
    [hostOptions.options],
  );

  const [countryCode, setCountryCode] = useState(
    request.hostingCountryCode &&
      !isCustomEntryCode(request.hostingCountryCode) &&
      request.hostingCountryCode !== RestOfWorld.code
      ? request.hostingCountryCode
      : '',
  );
  const [name, setName] = useState(lineupNameWithoutYear(request.name));
  const [year, setYear] = useState(String(request.year ?? ''));
  const [complete, setComplete] = useState(true);
  const [updateOf, setUpdateOf] = useState<string | undefined>();
  const suggest = useSuggestLineupMutation();
  const yearNumber = Number(year);
  const fullName = `${name.trim()} ${year}`.trim();
  const valid = !!countryCode && name.trim().length > 0 && yearNumber >= 1956;

  const matches = useLineupMatchesQuery({
    name: name,
    countryCode,
    year: yearNumber,
    enabled: valid && !offline,
  });
  const official = matches.data?.official ?? [];
  // Only the same country's same year can take an update; the rest are
  // listed so the fan sees what's there.
  const updatable = official.filter(
    (l) => l.countryCode === countryCode && l.year === yearNumber,
  );
  const otherOfficial = official.filter((l) => !updatable.includes(l));
  const suggested = matches.data?.suggested ?? [];

  const send = async () => {
    try {
      await suggest.mutateAsync({
        contestId: request.contestId,
        countryCode,
        name: fullName,
        year: yearNumber,
        complete,
        targetLineupId: updateOf,
      });
      toast.success(t('sent'));
      closeSuggestLineup();
    } catch (e) {
      toast.error(t(suggestionErrorKey(lineupErrorCode(e))));
    }
  };

  const titleId = `${ids}-title`;
  const heart = countryCode ? getHostingLogoByCountryCode(countryCode) : '';

  return (
    <Modal
      isOpen
      onClose={closeSuggestLineup}
      ariaLabelledBy={titleId}
      containerClassName="dp-dialog !w-[min(calc(100%-1.5rem),480px)] !mx-0 !rounded-2xl"
      contentClassName="dp-flat !px-4 !pt-[18px] !pb-3 2cols:!px-[22px] 2cols:!pt-[22px] 2cols:!pb-4"
      overlayClassName="!z-[1110]"
      unstyledSurface
      withBlur
      bottomContent={
        <ModalBottomContent
          onClose={closeSuggestLineup}
          onSave={() => void send()}
          isSaving={suggest.isPending}
          saveButtonDisabled={!valid || offline || !user}
          saveButtonText={
            offline
              ? tOffline('needsConnection')
              : updateOf
              ? t('ctaUpdate')
              : t('cta')
          }
          saveButtonIcon={<Send className="size-5" />}
          className="border-t border-[var(--hair)]"
        />
      }
    >
      <div className="flex flex-col gap-3 text-white">
        <div className="flex items-center gap-3">
          <img
            src={heart || getFlagPath('ww')}
            alt=""
            className="size-11 flex-none object-contain"
          />
          <div className="min-w-0">
            <h2
              id={titleId}
              className="m-0 text-[19px] font-extrabold leading-[1.25] tracking-[-.02em] text-balance"
            >
              {t('title')}
            </h2>
            <p className="mt-0.5 text-[13px] font-semibold leading-[1.45] text-white/75">
              {preview
                ? t('facts', {
                    name: request.name,
                    stages: preview.stages,
                    entries: preview.entries,
                  })
                : request.name}
            </p>
          </div>
        </div>

        <div className="dp-field flex min-w-0 flex-col justify-center overflow-hidden rounded-xl">
          <CustomSelect
            variant="combo"
            caption={t('country')}
            ariaLabel={t('country')}
            chevronOnPhone
            options={countryOptions}
            value={countryCode}
            onChange={(value) => {
              setCountryCode(value);
              setUpdateOf(undefined);
            }}
            id={`${ids}-country`}
            getImageClassName={hostingOptionImageClassName}
          />
        </div>
        <div className="flex gap-2.5">
          <Field
            label={t('finalName')}
            htmlFor={`${ids}-name`}
            className="min-w-0 flex-1"
          >
            <input
              id={`${ids}-name`}
              value={name}
              onChange={(e) => {
                setName(e.target.value.slice(0, 70));
                setUpdateOf(undefined);
              }}
              autoComplete="off"
              className={INPUT_CLASS}
            />
          </Field>
          <Field
            label={tCommon('year')}
            htmlFor={`${ids}-year`}
            className="w-[92px] flex-none"
          >
            <input
              id={`${ids}-year`}
              value={year}
              onChange={(e) => {
                setYear(e.target.value.replace(/\D/g, '').slice(0, 4));
                setUpdateOf(undefined);
              }}
              inputMode="numeric"
              autoComplete="off"
              className={INPUT_CLASS}
            />
          </Field>
        </div>

        {(official.length > 0 || suggested.length > 0) && (
          <div className="flex flex-col gap-2">
            <p className="px-0.5 text-[12.5px] font-bold text-white/75">
              {t('alreadyInLibrary')}
            </p>
            {updatable.map((lineup) => (
              <ChoiceRow
                key={lineup._id}
                type="checkbox"
                checked={updateOf === lineup._id}
                onChange={() =>
                  setUpdateOf((id) =>
                    id === lineup._id ? undefined : lineup._id,
                  )
                }
                title={lineup.name}
                hint={t('officialMatch', {
                  entries: lineup.entriesCount,
                  credited: lineup.contributors[0]?.username ? 'yes' : 'no',
                  by: lineup.contributors[0]?.username ?? '',
                })}
              />
            ))}
            {otherOfficial.map((lineup) => (
              <p
                key={lineup._id}
                className="px-0.5 text-[12.5px] font-semibold leading-[1.45] text-white/70"
              >
                {t('officialOther', { name: lineup.name })}
              </p>
            ))}
            {suggested.map((s) => (
              <p
                key={s._id}
                className="px-0.5 text-[12.5px] font-semibold leading-[1.45] text-white/70"
              >
                {t('suggestedMatch', {
                  name: s.name,
                  credited: s.username ? 'yes' : 'no',
                  by: s.username ?? '',
                })}
              </p>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 2cols:grid-cols-2">
          <ChoiceRow
            type="radio"
            name={`${ids}-complete`}
            checked={complete}
            onChange={() => setComplete(true)}
            title={t('complete')}
            hint={t('completeHint')}
          />
          <ChoiceRow
            type="radio"
            name={`${ids}-complete`}
            checked={!complete}
            onChange={() => setComplete(false)}
            title={t('announcing')}
            hint={t('announcingHint')}
          />
        </div>

        {preview && preview.rows.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-[var(--hair)] pt-3">
            <p className="flex justify-between text-[12.5px] font-bold text-white/75">
              <span>{t('previewTitle')}</span>
              <span>{preview.stageName}</span>
            </p>
            {preview.rows.map((row) => (
              <div key={row.code} className="flex flex-col gap-0.5">
                <EntryRowPreview
                  name={row.name}
                  flag={row.flag ?? ''}
                  placeholder=""
                  code={isCustomEntryCode(row.code) ? undefined : row.code}
                  cap={null}
                />
                {row.song && (
                  <span className="truncate pl-1 text-[12px] font-semibold text-white/60">
                    {row.song}
                  </span>
                )}
              </div>
            ))}
            {preview.more > 0 && (
              <p className="text-[12.5px] font-semibold text-white/55">
                {t('previewMore', {
                  count: preview.more,
                  stages: preview.stages,
                })}
              </p>
            )}
            {user && (
              <p className="mt-1 border-t border-[var(--hair)] pt-2 text-[12.5px] font-bold text-white/75">
                {t('credit', { username: user.username })}
              </p>
            )}
          </div>
        )}

        <p className="text-[13px] font-semibold leading-[1.5] text-white/80 text-pretty">
          {t('consent')}
        </p>
      </div>
    </Modal>
  );
};

export default SuggestLineupModal;
