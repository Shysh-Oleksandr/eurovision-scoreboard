'use client';

import {
  ChevronDown,
  CopyPlus,
  Flag,
  Image as ImageIcon,
  Layers,
  Link2,
  Share2,
  Trash2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useState } from 'react';

import Image from 'next/image';

import {
  openCopySeason,
  openDeleteSeason,
  openSeasonShareImage,
  useSeasonUiStore,
} from './seasonUiStore';

import { BookmarkCheckIcon } from '@/assets/icons/BookmarkCheckIcon';
import { BookmarkIcon } from '@/assets/icons/BookmarkIcon';
import { ThumbsUpIcon } from '@/assets/icons/ThumbsUpIcon';
import { ThumbsUpSolidIcon } from '@/assets/icons/ThumbsUpSolidIcon';
import Button from '@/components/common/Button';
import OverflowMenu, {
  type OverflowMenuEntry,
} from '@/components/common/OverflowMenu';
import UserInfo from '@/components/common/UserInfo';
import { useHandleShare } from '@/components/setup/hooks/useHandleShare';
import { useLoadContest } from '@/components/setup/hooks/useLoadContest';
import { getFlagPath } from '@/helpers/getFlagPath';
import { buildShareUrl } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { languageTag } from '@/i18n/catalog';
import { openSeasonById } from '@/seasons/seasonActions';
import { seasonApi } from '@/seasons/seasonApi';
import {
  contestTitle,
  finalTiles,
  mainOf,
  seasonFacts,
  seasonLogo,
} from '@/seasons/seasonFacts';
import { useSeasonStore } from '@/seasons/seasonStore';
import { type ContestSeason, isLocalId } from '@/seasons/types';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { openReportDialog } from '@/state/reportDialogStore';
import { openSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';

interface SeasonCardProps {
  season: ContestSeason;
  /** Someone else's: like, save, Report, Make it yours. */
  likedByMe?: boolean;
  savedByMe?: boolean;
  onLike?: (id: string) => void;
  onSave?: (id: string) => void;
}

/**
 * A season in the Contests library's Seasons view (spec §4, Phase 4): one
 * card for the season, in the contest card's layout. Your own opens where it
 * was left; someone's is made yours with "Make it yours" (Start fresh / Keep
 * their results), and its contests open on their own like any public
 * contest. A copy says whose it's based on.
 */
const SeasonCard: React.FC<SeasonCardProps> = ({
  season,
  likedByMe,
  savedByMe,
  onLike,
  onSave,
}) => {
  const t = useTranslations('seasons.library');
  const tRow = useTranslations('seasons.row');
  const tHeader = useTranslations('seasons.header');
  const tAll = useTranslations();
  const locale = useLocale();
  const offline = useIsOffline();
  const user = useAuthStore((state) => state.user);
  const openId = useSeasonStore((state) => state.seasonId);
  const handleShare = useHandleShare();
  const loadContest = useLoadContest();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const local = isLocalId(season._id);
  const mine = local || !season.userId || season.userId === user?._id;
  const main = mainOf(season);
  const facts = seasonFacts(season);
  const { logo, isExisting } = seasonLogo(
    season.logoUrl,
    main?.hostingCountryCode,
  );
  const when = season.updatedAt
    ? new Date(season.updatedAt).toLocaleDateString(languageTag(locale), {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;
  const mainState = main?.winner
    ? tRow('finished')
    : main?.isSimulationStarted
    ? tAll('widgets.contests.inProgress')
    : tAll('widgets.contests.notStarted');

  const openMine = async (contestId?: string) => {
    setBusy(contestId ?? 'season');
    try {
      await openSeasonById(season._id, contestId);
      useGeneralStore.getState().setIsContestsModalOpen(false);
      closeSharedSeason();
    } catch {
      toast.error(tAll('widgets.contests.failedToLoadContest'));
    } finally {
      setBusy(null);
    }
  };

  /** Someone's contest opens on its own, like any public contest. */
  const openTheirs = async (contestId: string) => {
    setBusy(contestId);
    try {
      const contest = await seasonApi.getContestRecord(contestId);

      await loadContest(contest);
      closeSharedSeason();
    } catch {
      toast.error(tAll('widgets.contests.failedToLoadContest'));
    } finally {
      setBusy(null);
    }
  };

  const makeItYours = () =>
    openCopySeason({
      seasonId: season._id,
      name: season.name,
      ...(season.creator?.username
        ? { username: season.creator.username }
        : {}),
    });

  const rows = [
    ...(main
      ? [
          {
            _id: main._id,
            name: contestTitle(main),
            state: `${t('mainContest')}, ${mainState}`,
          },
        ]
      : []),
    ...finalTiles(season)
      .filter((tile) => tile.contest)
      .map((tile) => ({
        _id: tile.contest!._id,
        name: contestTitle(tile.contest!),
        state:
          tile.state === 'withdrawn'
            ? tRow('withdrawn')
            : tile.contest!.winner
            ? tile.contest!.winner.name ?? tRow('finished')
            : tile.contest!.currentStageIndex === undefined
            ? tRow('notStarted')
            : tile.contest!.stageNames[tile.contest!.currentStageIndex] ??
              tRow('notStarted'),
      })),
  ];

  const shareable = season.isPublic && !local;
  const menu: OverflowMenuEntry[] = [
    ...(shareable
      ? ([
          {
            icon: <Link2 className="size-4" />,
            label: tAll('widgets.copyLink'),
            onClick: () => {
              navigator.clipboard.writeText(
                buildShareUrl({ season: season._id }),
              );
              toast.success(tAll('graphics.gallery.toast.linkCopied'));
            },
          },
          {
            icon: <Share2 className="size-4" />,
            label: tAll('simulation.header.share'),
            onClick: () => void handleShare('season', season._id, season.name),
          },
        ] as OverflowMenuEntry[])
      : []),
    {
      icon: <ImageIcon className="size-4" />,
      label: t('shareImage'),
      onClick: () => openSeasonShareImage(season._id),
    },
    ...(!mine
      ? ([
          'hr',
          {
            icon: <Flag className="size-4" />,
            label: tAll('moderation.report'),
            onClick: () =>
              openReportDialog({
                type: 'season',
                id: season._id,
                name: season.name,
                creator: season.creator,
              }),
          },
        ] as OverflowMenuEntry[])
      : ([
          'hr',
          {
            icon: <Trash2 className="size-4" />,
            label: tHeader('delete'),
            variant: 'danger',
            disabled: offline && !local,
            onClick: () => openDeleteSeason(season._id),
          },
        ] as OverflowMenuEntry[])),
  ];

  const details = [
    when,
    mine
      ? local
        ? t('onDevice')
        : season.isPublic
        ? tAll('widgets.public')
        : tAll('widgets.private')
      : null,
    season.basedOn
      ? season.basedOn.username
        ? t('basedOn', {
            season: season.basedOn.name ?? t('deletedSeason'),
            user: season.basedOn.username,
          })
        : t('basedOnNoUser', {
            season: season.basedOn.name ?? t('deletedSeason'),
          })
      : null,
  ].filter((text): text is string => !!text);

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
            {t('kind', { count: facts.finals })}
          </p>
          <p className="mt-0.5 text-[13px] font-semibold leading-snug text-white/75">
            {t('progress', {
              finished: facts.finishedFinals,
              decided: facts.decided,
              total: facts.countries,
            })}
          </p>
          {details.length > 0 && (
            <p className="mt-1.5 line-clamp-2 text-[12.5px] font-semibold leading-[1.45] text-white/55">
              {details.map((text) => (
                <span
                  key={text}
                  className="mr-3.5 inline-block max-w-full truncate align-bottom last:mr-0"
                >
                  {text}
                </span>
              ))}
            </p>
          )}

          <div className="flex-1 min-h-[12px]" />

          {!mine && season.creator && (
            <UserInfo user={season.creator as never} size="sm" />
          )}

          {expanded && (
            <ul className="mb-1 mt-2 flex flex-col divide-y divide-[var(--hair)] rounded-xl border border-[var(--hair)]">
              {rows.map((row) => (
                <li key={row._id} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-extrabold">
                      {row.name}
                    </span>
                    <span className="block truncate text-[12px] font-semibold text-white/65">
                      {row.state}
                    </span>
                  </span>
                  <Button
                    variant="surface"
                    size="md"
                    className="!h-[34px] px-3"
                    disabled={offline && !local}
                    isLoading={busy === row._id}
                    onClick={() =>
                      void (mine ? openMine(row._id) : openTheirs(row._id))
                    }
                  >
                    {mine ? t('open') : tAll('common.load')}
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center gap-2 mt-3">
            {mine ? (
              <Button
                variant="cta"
                size="lg"
                className="flex-1 min-w-[120px] justify-center !uppercase"
                disabled={(offline && !local) || openId === season._id}
                isLoading={busy === 'season'}
                onClick={() => void openMine()}
              >
                {t('open')}
              </Button>
            ) : (
              <Button
                variant="cta"
                size="lg"
                className="flex-1 min-w-[120px] justify-center !uppercase"
                Icon={<CopyPlus className="size-[18px]" />}
                disabled={offline}
                onClick={makeItYours}
              >
                {t('makeItYours')}
              </Button>
            )}
            <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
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
              {!mine && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      user ? onLike?.(season._id) : openSignIn('react')
                    }
                    disabled={offline}
                    aria-label={tAll('widgets.like')}
                    aria-pressed={!!likedByMe}
                    className={`dp-lib-toggle inline-flex items-center gap-1.5 h-11 px-3 rounded-[10px] text-[13.5px] font-bold disabled:opacity-40 disabled:cursor-not-allowed ${
                      likedByMe ? 'is-on' : ''
                    }`}
                  >
                    {likedByMe ? (
                      <ThumbsUpSolidIcon className="size-[19px]" />
                    ) : (
                      <ThumbsUpIcon className="size-[19px]" />
                    )}
                    {!!season.likes && (
                      <span className="tabular-nums">{season.likes}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      user ? onSave?.(season._id) : openSignIn('react')
                    }
                    disabled={offline}
                    aria-label={tAll('widgets.save')}
                    aria-pressed={!!savedByMe}
                    className={`dp-lib-toggle inline-flex items-center gap-1.5 h-11 px-3 rounded-[10px] text-[13.5px] font-bold disabled:opacity-40 disabled:cursor-not-allowed ${
                      savedByMe ? 'is-on' : ''
                    }`}
                  >
                    {savedByMe ? (
                      <BookmarkCheckIcon className="size-[19px]" />
                    ) : (
                      <BookmarkIcon className="size-[19px]" />
                    )}
                    {!!season.saves && (
                      <span className="tabular-nums">{season.saves}</span>
                    )}
                  </button>
                </>
              )}
              <OverflowMenu items={menu} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/** A shared season's card closes once something of it opens. */
const closeSharedSeason = () =>
  useSeasonUiStore.setState({ sharedSeasonId: null });

export default SeasonCard;
