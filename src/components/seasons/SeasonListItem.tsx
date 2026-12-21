'use client';

import { ChevronDown, Layers, MoreHorizontal, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useState } from 'react';

import Image from 'next/image';

import { openDeleteSeason } from './seasonUiStore';

import AnchoredMenu from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import { getFlagPath } from '@/helpers/getFlagPath';
import { toast } from '@/helpers/toast';
import { languageTag } from '@/i18n/catalog';
import { openSeasonById } from '@/seasons/seasonActions';
import { contestTitle, seasonLogo } from '@/seasons/seasonFacts';
import { useMySeasonsQuery } from '@/seasons/seasonQueries';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import type { Contest, ContestSeasonListing } from '@/types/contest';

/**
 * A season in Contests → Yours (spec §4, mock 02 §7): one card for the
 * season, in the contest card's layout (logo panel, facts ranked as for
 * contests, the quiet line). Open goes to the contest last played; its
 * contests open from "Show its contests", never as cards of their own.
 */
const SeasonListItem: React.FC<{
  contest: Contest & { season: ContestSeasonListing };
}> = ({ contest }) => {
  const t = useTranslations('seasons.library');
  const tRow = useTranslations('seasons.row');
  const tWidgets = useTranslations('widgets');
  const tHeader = useTranslations('seasons.header');
  const locale = useLocale();
  const offline = useIsOffline();
  const openId = useSeasonStore((state) => state.seasonId);
  const { season } = contest;
  // The account's list names a copy's source ("Based on … by …").
  const { data: mySeasons } = useMySeasonsQuery();
  const basedOn = mySeasons?.find((s) => s._id === season._id)?.basedOn;
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  const countries = Object.values(season.countries ?? {});
  const inContest = countries.filter((c) => c.selection !== 'withdrawn');
  const finished = season.nationalFinals.filter((f) => f.winner).length;
  const decided = inContest.filter(
    (c) =>
      c.entrySource === 'season' ||
      c.entrySource === 'official' ||
      c.entrySource === 'edition' ||
      (c.selection === 'national-final' &&
        !!season.nationalFinals.find((f) => f._id === c.contestId)?.winner),
  ).length;
  const { logo, isExisting } = seasonLogo(
    season.logoUrl,
    contest.hostingCountryCode,
  );
  const when = new Date(
    season.updatedAt ?? contest.updatedAt,
  ).toLocaleDateString(languageTag(locale), { month: 'short', day: 'numeric' });
  const mainState = contest.winner
    ? tRow('finished')
    : contest.isSimulationStarted
    ? tWidgets('contests.inProgress')
    : tWidgets('contests.notStarted');

  const open = async (contestId?: string) => {
    setBusy(contestId ?? 'season');
    try {
      await openSeasonById(season._id, contestId);
      useGeneralStore.getState().setIsContestsModalOpen(false);
    } catch {
      toast.error(tWidgets('contests.failedToLoadContest'));
    } finally {
      setBusy(null);
    }
  };

  const rows = [
    {
      _id: contest._id,
      name: contestTitle(contest),
      state: mainState,
      main: true,
    },
    ...season.nationalFinals.map((f) => ({
      _id: f._id,
      name: f.name,
      state: f.winner
        ? f.winner.name ?? tRow('finished')
        : f.currentStageIndex === undefined
        ? tRow('notStarted')
        : `${f.currentStageIndex + 1}/${f.stageCount}`,
      main: false,
    })),
  ];

  return (
    <div className="relative rounded-[18px] border border-hair bg-p-900 overflow-hidden">
      <div className="grid gap-4 p-4 sm:[grid-template-columns:minmax(0,230px)_1fr] grid-cols-1">
        <div className="relative flex sm:flex-col items-center sm:justify-center gap-2.5 rounded-[12px] text-left sm:text-center sm:py-[18px] sm:px-[14px] sm:bg-black/20 overflow-hidden">
          <Image
            src={logo}
            alt=""
            className={`flex-none overflow-visible rounded-sm ${
              isExisting
                ? 'sm:w-[52px] w-[36px] sm:h-[52px] h-[36px] object-cover'
                : 'w-[52px] h-[40px] object-contain'
            }`}
            width={52}
            height={52}
            onError={(e) => {
              e.currentTarget.src = getFlagPath('ww');
            }}
            unoptimized
          />
          <h3 className="text-white font-[800] leading-tight sm:text-[17px] text-[16px] tracking-[-0.02em] text-balance">
            {season.name}
          </h3>
        </div>

        <div className="flex flex-col min-w-0">
          {season.description && (
            <p className="text-white/70 line-clamp-2 leading-[1.5] mb-2.5 text-[13.5px]">
              {season.description}
            </p>
          )}
          <p className="flex items-center gap-1.5 text-[14px] font-bold leading-snug text-white">
            <Layers
              className="size-4 flex-none text-accent"
              aria-hidden="true"
            />
            {t('kind', { count: season.nationalFinals.length })}
          </p>
          <p className="mt-0.5 text-[13px] font-semibold leading-snug text-white/75">
            {t('progress', {
              finished,
              decided,
              total: inContest.length,
            })}
          </p>
          <p className="mt-1.5 text-[12.5px] font-semibold leading-[1.45] text-white/55">
            <span className="mr-3.5">{when}</span>
            <span className="mr-3.5">
              {season.isPublic ? tWidgets('public') : tWidgets('private')}
            </span>
            {basedOn?.name && (
              <span className="mr-3.5">
                {basedOn.username
                  ? t('basedOn', {
                      season: basedOn.name,
                      user: basedOn.username,
                    })
                  : t('basedOnNoUser', { season: basedOn.name })}
              </span>
            )}
            <span>
              {contestTitle(contest)}: {mainState}
            </span>
          </p>

          <div className="flex-1 min-h-[12px]" />

          {expanded && (
            <ul className="mb-1 mt-2 flex flex-col divide-y divide-[var(--hair)] rounded-xl border border-[var(--hair)]">
              {rows.map((row) => (
                <li key={row._id} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-extrabold">
                      {row.name}
                    </span>
                    <span className="block truncate text-[12px] font-semibold text-white/65">
                      {row.main
                        ? `${t('mainContest')}, ${row.state}`
                        : row.state}
                    </span>
                  </span>
                  <Button
                    variant="surface"
                    size="md"
                    className="!h-[34px] px-3"
                    disabled={offline}
                    isLoading={busy === row._id}
                    onClick={() => void open(row._id)}
                  >
                    {t('open')}
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <Button
              variant="cta"
              size="lg"
              className="flex-1 min-w-[120px] justify-center !uppercase"
              disabled={offline || openId === season._id}
              isLoading={busy === 'season'}
              onClick={() => void open()}
            >
              {t('open')}
            </Button>
            <Button
              variant="surface"
              size="lg"
              className="dp-act--quiet"
              aria-expanded={expanded}
              Icon={
                <ChevronDown
                  className={`size-4 transition-transform ${
                    expanded ? 'rotate-180' : ''
                  }`}
                />
              }
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? t('hideContests') : t('showContests')}
            </Button>
            <Button
              variant="surface"
              size="lg"
              className="!w-11"
              aria-label={tHeader('menu')}
              title={tHeader('menu')}
              Icon={<MoreHorizontal className="size-[18px]" />}
              onClick={(e) => {
                const target = e.currentTarget;

                setMenuAnchor((v) => (v ? null : target));
              }}
            />
            <AnchoredMenu
              open={!!menuAnchor}
              anchor={menuAnchor}
              onClose={() => setMenuAnchor(null)}
              placement="bottom-end"
              items={[
                {
                  label: tHeader('delete'),
                  icon: <Trash2 className="size-4" />,
                  variant: 'danger',
                  disabled: offline,
                  onClick: () => openDeleteSeason(season._id),
                },
              ]}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SeasonListItem;
