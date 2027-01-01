'use client';
import {
  BookOpen,
  Check,
  CopyCheck,
  CalendarPlus,
  CopyPlus,
  Dices,
  Globe,
  History,
  Split,
  Lock,
  MonitorSmartphone,
  MoreHorizontal,
  Music,
  PencilLine,
  Users,
  Send,
  Layers,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

import dynamic from 'next/dynamic';
import Image from 'next/image';

import { useContestSave } from './useContestSave';

import { api } from '@/api/client';
import { ArrowDownAndUpIcon } from '@/assets/icons/ArrowDownAndUpIcon';
import { ListPlusIcon } from '@/assets/icons/ListPlusIcon';
import { RestartIcon } from '@/assets/icons/RestartIcon';
import { SaveIcon } from '@/assets/icons/SaveIcon';
import { openEventFromContest } from '@/calendar/openEventFromContest';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import { toastWithAction } from '@/components/common/ToastBody';
import { Tooltip } from '@/components/common/Tooltip';
import LineupStatusText from '@/components/lineupLibrary/LineupStatusText';
import { openSuggestLineup } from '@/components/lineupLibrary/suggestLineupStore';
import SeasonChangedLine, {
  NationalFinalRerunLine,
} from '@/components/seasons/SeasonChangedLine';
import SeasonHintLine from '@/components/seasons/SeasonHintLine';
import { useMakeItASeason } from '@/components/seasons/useMakeItASeason';
import DrawToggleButton, {
  useDrawToggle,
} from '@/components/setup/allocation-draw/DrawToggleButton';
import { useReplayRealShow } from '@/components/setup/hooks/useReplayRealShow';
import { useSetupUiStore } from '@/components/setup/hub/state/setupUiStore';
import ContestLogo from '@/contestLogo/ContestLogo';
import { LOGO_LIMITS } from '@/contestLogo/model';
import { useContestLogo } from '@/contestLogo/useContestLogo';
import { useScoreboardLogo } from '@/editionLogos/useEditionLogo';
import { useFirstVisitStore } from '@/firstVisit/store';
import { getFlagPath } from '@/helpers/getFlagPath';
import type { EditionSeries } from '@/history/editionsData';
import { hasHistoryEdition } from '@/history/editionYears.generated';
import { openHistory } from '@/history/navigation';
import { historyPath } from '@/history/route';
import { useConfirmation } from '@/hooks/useConfirmation';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { languageTag } from '@/i18n/catalog';
import { useSetupKind } from '@/realSetup/compare';
import { restoreRealSetup } from '@/realSetup/restore';
import { saveOpenSeasonContest } from '@/seasons/seasonActions';
import { useSeasonStore } from '@/seasons/seasonStore';
import { openEntrySongsEditor } from '@/state/entrySongsEditorStore';
import { useGeneralStore } from '@/state/generalStore';
import { useHelpRequest } from '@/state/helpStore';
import { openSignIn } from '@/state/signInStore';
import { useAuthStore } from '@/state/useAuthStore';
import { openWhatIf } from '@/state/whatIfStore';
import { getHostingCountryLogo } from '@/theme/hosting';

const DeviceDetailsDialog = dynamic(() => import('./DeviceDetailsDialog'), {
  ssr: false,
});
const LogoDialog = dynamic(() => import('@/contestLogo/LogoDialog'), {
  ssr: false,
});

/**
 * Layouts from roomiest to tightest, picked by `useFitStep` (see
 * `.dp-cc-layout` in styles.css): one row while the title and every
 * button fit; then the buttons move under the title; then Reset / Reorder /
 * Add stage go into the ⋯ menu, Select drops its label, and last the draw
 * toggle joins the menu. Save always keeps its label.
 */
const CARD_STEPS = [
  { layout: 'row', tools: 'all', draw: 'full' },
  { layout: 'row', tools: 'all', draw: 'short' },
  { layout: 'stack', tools: 'all', draw: 'full' },
  { layout: 'stack', tools: 'all', draw: 'short' },
  { layout: 'stack', tools: 'menu', draw: 'short' },
  { layout: 'stack', tools: 'compact', draw: 'short' },
  { layout: 'stack', tools: 'compact', draw: 'menu' },
] as const;

const TOOL_CLASS = '!h-[38px]';
const ICON_TOOL_CLASS = '!h-[38px] !w-[38px]';

interface ContestCardProps {
  onReorderClick: () => void;
  onAddStageClick: () => void;
  /** Setup diverged from the loaded contest snapshot. */
  hasUnsavedChanges: boolean;
  /** The calmer setup: the lineup's tools wait behind Change the lineup. */
  calm?: boolean;
}

const ContestCard: React.FC<ContestCardProps> = ({
  onReorderClick,
  onAddStageClick,
  hasUnsavedChanges,
  calm = false,
}) => {
  const kind = useSetupKind();
  const t = useTranslations();
  const locale = useLocale();
  const drawToggle = useDrawToggle();
  const cardRef = useRef<HTMLDivElement>(null);
  const step = CARD_STEPS[useFitStep(cardRef, CARD_STEPS)];

  const user = useAuthStore((state) => state.user);
  const contestName = useGeneralStore((state) => state.settings.contestName);
  const contestYear = useGeneralStore((state) => state.settings.contestYear);
  const description = useGeneralStore((state) =>
    state.settings.contestDescription.trim(),
  );
  const showHostingCountryLogo = useGeneralStore(
    (state) => state.settings.showHostingCountryLogo,
  );
  const getHostingCountry = useGeneralStore((state) => state.getHostingCountry);
  const shouldUse2026WhiteHeartFlags = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const activeContest = useGeneralStore((state) => state.activeContest);
  const setContestToLoadGlobal = useGeneralStore(
    (state) => state.setContestToLoad,
  );

  const selectionMode = useSetupUiStore((state) => state.selectionMode);
  const setSelectionMode = useSetupUiStore((state) => state.setSelectionMode);

  const isOwner = useMemo(
    () => !activeContest || activeContest.userId.toString() === user?._id,
    [activeContest, user],
  );

  const { logo, isExisting } = getHostingCountryLogo(
    getHostingCountry(),
    true,
    shouldUse2026WhiteHeartFlags,
  );

  const [moreAnchor, setMoreAnchor] = useState<HTMLElement | null>(null);
  const moreRef = useRef<HTMLSpanElement>(null);
  // Save on a contest the user already saved stores it in one tap; anything
  // else (not saved yet, someone else's) opens the save dialog.
  const {
    save: onSaveClick,
    openDialog: openSaveDialog,
    ownsOpenContest,
    isSaving,
    offline,
    dialogElement: saveDialogElement,
  } = useContestSave({
    returnFocusTo: () => moreRef.current?.querySelector('button'),
  });

  // The logo (its own or its edition's), or the heart, opens where it's changed: Edit details
  // for a saved contest of the user's own, else a dialog that keeps it on
  // this device (docs/contest-logo.md §4).
  const ownLogo = useContestLogo();
  const contestLogo = useScoreboardLogo();
  const isWide = useMediaQuery('(min-width: 576px)');
  const [logoDialog, setLogoDialog] = useState<{
    key: number;
    open: boolean;
  } | null>(null);
  const logoLabel = ownLogo ? t('contestLogo.change') : t('contestLogo.add');
  const onLogoClick = () => {
    if (ownsOpenContest) openSaveDialog('details', { focusLogo: true });
    else setLogoDialog((prev) => ({ key: (prev?.key ?? 0) + 1, open: true }));
  };

  // Its name, year and host: the same two ways. Offline a saved contest's
  // stay on this device too, until the next save.
  const [detailsDialog, setDetailsDialog] = useState<{
    key: number;
    open: boolean;
  } | null>(null);
  const onDetailsClick = () => {
    if (ownsOpenContest && !offline) openSaveDialog('details');
    else
      setDetailsDialog((prev) => ({ key: (prev?.key ?? 0) + 1, open: true }));
  };

  useHelpRequest('contestDetails', onDetailsClick);

  const { confirm: confirmResetContest } = useConfirmation();
  const realShow = useReplayRealShow();
  const year = useGeneralStore((state) => state.year);
  const contestType = useGeneralStore((state) => state.settings.contestType);

  // Inside a season the contest saves on its own (spec §3): no Save, no
  // "Unsaved changes", a quiet "Saved" naming the season instead.
  const seasonName = useSeasonStore((state) => state.season?.name ?? null);
  const seasonStatus = useSeasonStore((state) => state.status);
  const seasonSavedAt = useSeasonStore((state) => state.lastSavedAt);
  const inSeason = seasonName !== null;
  const { make: onMakeItASeason, making: makingSeason } = useMakeItASeason();

  const onBackToReal = () => {
    const undo = restoreRealSetup();

    if (!undo) return;
    toastWithAction({
      type: 'info',
      message: t('firstVisit.backDone'),
      action: t('simulation.header.undo'),
      doneLabel: t('firstVisit.undoDone'),
      onAction: undo,
    });
  };

  const onResetClick = () => {
    if (!activeContest) return;

    confirmResetContest({
      key: 'reset-contest',
      title: t('widgets.contests.confirmResetContestTitle'),
      description: t('widgets.contests.confirmResetContestDescription'),
      confirmText: t('settings.confirmations.resetContest'),
      onConfirm: async () => {
        const { data } = await api.get(
          `/contests/${activeContest._id}/snapshot`,
        );

        setContestToLoadGlobal({ contest: activeContest, snapshot: data });
      },
    });
  };

  // Where the contest lives, then its save state.
  const where = !activeContest
    ? {
        icon: <MonitorSmartphone className="size-[15px]" />,
        label: t('setup.eventSetupModal.contestOnThisDevice'),
      }
    : !isOwner
    ? {
        icon: <Users className="size-[15px]" />,
        label: t('widgets.community'),
      }
    : activeContest.isPublic
    ? { icon: <Globe className="size-[15px]" />, label: t('widgets.public') }
    : { icon: <Lock className="size-[15px]" />, label: t('widgets.private') };
  const seasonSavedLine = (() => {
    if (seasonName === null) return null;
    if (seasonStatus === 'conflict')
      return { accent: true, text: t('seasons.card.conflict') };
    if (seasonStatus === 'failed')
      return { accent: true, text: t('seasons.card.failed') };
    if (
      seasonStatus === 'device' ||
      seasonStatus === 'offline' ||
      !seasonSavedAt
    )
      return {
        accent: false,
        text: t('seasons.card.savedOnDevice', { season: seasonName }),
      };

    return {
      accent: false,
      text: t('seasons.card.savedIn', {
        season: seasonName,
        time: new Date(seasonSavedAt).toLocaleTimeString(languageTag(locale), {
          hour: '2-digit',
          minute: '2-digit',
        }),
      }),
    };
  })();
  const savedOn =
    activeContest && isOwner
      ? new Date(activeContest.updatedAt).toLocaleDateString(
          languageTag(locale),
          {
            hour: '2-digit',
            minute: '2-digit',
            month: 'short',
            day: 'numeric',
          },
        )
      : null;

  const secondaryInMenu = step.tools !== 'all';
  const drawInMenu = step.draw === 'menu';
  const detailsItem: AnchoredMenuEntry = {
    label: t('widgets.contests.saveDialog.menuEditDetails'),
    icon: <PencilLine className="size-4" />,
    onClick: onDetailsClick,
  };
  const seasonItems: AnchoredMenuEntry[] = inSeason
    ? [
        detailsItem,
        {
          label: t('seasons.card.saveCopy'),
          icon: <CopyPlus className="size-4" />,
          description: offline
            ? t('offline.needsConnection')
            : t('seasons.card.saveCopyHint'),
          disabled: offline,
          onClick: () => {
            if (!user) {
              openSignIn('contest');

              return;
            }
            void saveOpenSeasonContest().then(() => openSaveDialog('new'));
          },
        },
      ]
    : [];
  const saveItems: AnchoredMenuEntry[] = inSeason
    ? seasonItems
    : ownsOpenContest
    ? [
        detailsItem,
        {
          label: t('widgets.contests.saveDialog.menuSaveAsNew'),
          icon: <CopyPlus className="size-4" />,
          description: offline ? t('offline.needsConnection') : undefined,
          disabled: offline,
          onClick: () => openSaveDialog('new'),
        },
        // Offered to the national final library (ADR 0003).
        {
          label: t('lineupLibrary.suggest.menuItem'),
          icon: <Send className="size-4" />,
          description: offline
            ? t('offline.needsConnection')
            : t('lineupLibrary.suggest.menuHint'),
          disabled: offline,
          onClick: () =>
            activeContest &&
            openSuggestLineup({
              contestId: activeContest._id,
              name: activeContest.name,
              year: activeContest.year,
              hostingCountryCode: activeContest.hostingCountryCode,
            }),
        },
        // A countdown to the real show, with this contest as its lineup.
        {
          label: t('calendar.addEventFromContest'),
          icon: <CalendarPlus className="size-4" />,
          description: !activeContest?.isPublic
            ? t('calendar.contestMustBePublic')
            : offline
            ? t('offline.needsConnection')
            : undefined,
          disabled: offline || !activeContest?.isPublic,
          onClick: () => activeContest && openEventFromContest(activeContest),
        },
      ]
    : [detailsItem];
  const toolItems: AnchoredMenuEntry[] = [
    ...(drawInMenu
      ? [
          {
            label: t('setup.allocationDraw.title'),
            description: drawToggle.available
              ? undefined
              : drawToggle.shortReason ?? undefined,
            icon: <Dices className="size-4" />,
            trailing: drawToggle.enabled ? (
              <Check className="size-4 text-accent" />
            ) : undefined,
            disabled: !drawToggle.available,
            onClick: drawToggle.toggle,
          },
          'hr' as const,
        ]
      : []),
    ...(secondaryInMenu
      ? [
          {
            label: t('setup.eventSetupModal.reorderStages'),
            icon: <ArrowDownAndUpIcon className="size-4" />,
            onClick: onReorderClick,
          },
          {
            label: t('setup.eventStageModal.addStage'),
            icon: <ListPlusIcon className="size-4" />,
            onClick: onAddStageClick,
          },
          ...(activeContest
            ? [
                'hr' as const,
                {
                  label: t('common.reset'),
                  icon: <RestartIcon className="size-4" />,
                  onClick: onResetClick,
                },
              ]
            : []),
        ]
      : []),
  ];
  // The whole lineup's artists and songs: always in the ⋯ menu. Then, for
  // a past Eurovision, its real show with the real votes and its what-ifs.
  const contestItems: AnchoredMenuEntry[] = [
    {
      label: t('setup.entrySongs.title'),
      icon: <Music className="size-4" />,
      onClick: () => openEntrySongsEditor(),
    },
    ...(realShow.available
      ? [
          {
            label: t('realShow.menuItem'),
            icon: <History className="size-4" />,
            onClick: () => realShow.replay(),
          },
          {
            label: t('realShow.whatIfMenuItem'),
            icon: <Split className="size-4" />,
            onClick: openWhatIf,
          },
        ]
      : []),
    // The real edition in History (docs/history.md).
    ...(hasHistoryEdition(contestType, Number(year))
      ? [
          {
            label: t('history.waysIn.see'),
            icon: <BookOpen className="size-4" />,
            onClick: () =>
              openHistory(
                historyPath({
                  kind: 'edition',
                  series: contestType as EditionSeries,
                  year: Number(year),
                }),
              ),
          },
        ]
      : []),
  ];
  // Last, with what it's for: the only way into seasons from the hub.
  const makeSeasonItems: AnchoredMenuEntry[] =
    inSeason || !isOwner
      ? []
      : [
          'hr' as const,
          {
            label: t('seasons.make.menuItem'),
            icon: <Layers className="size-4" />,
            description:
              user && offline
                ? t('offline.needsConnection')
                : t('seasons.make.menuHint', {
                    contest: `${contestName} ${contestYear}`.trim(),
                  }),
            disabled: makingSeason || (!!user && offline),
            onClick: () => void onMakeItASeason(),
          },
        ];
  const moreItems: AnchoredMenuEntry[] = [
    ...saveItems,
    ...(saveItems.length ? ['hr' as const] : []),
    ...contestItems,
    ...(toolItems.length && !calm ? ['hr' as const] : []),
    ...(calm ? [] : toolItems),
    ...makeSeasonItems,
  ];

  return (
    <>
      <div className="dp-contest-card px-3 py-[13px] 2cols:px-4 2cols:py-[15px] rounded-[14px] text-white">
        {/* Measured without the card's padding: buttons running into the
            padding would not show up as overflow. */}
        <div
          ref={cardRef}
          className="dp-cc-layout"
          {...fitStepAttributes(step)}
          // The ⋯ menu holds Artists and songs (and Edit details / Save as
          // new): shown at every step.
          data-save-menu=""
        >
          <div className="dp-cc-head flex items-center gap-2.5 2cols:gap-[13px] min-w-0">
            {(contestLogo || showHostingCountryLogo) && (
              <button
                type="button"
                onClick={onLogoClick}
                aria-label={logoLabel}
                title={logoLabel}
                className="flex-none rounded-lg transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {contestLogo ? (
                  <ContestLogo
                    logo={contestLogo}
                    limits={isWide ? LOGO_LIMITS.card : LOGO_LIMITS.cardPhone}
                  />
                ) : (
                  <Image
                    src={logo}
                    alt=""
                    className={`rounded-sm ${
                      isExisting
                        ? 'w-[32px] h-[32px] 2cols:w-[40px] 2cols:h-[40px] overflow-visible'
                        : 'w-[40px] h-[30px] object-cover'
                    }`}
                    width={40}
                    height={40}
                    onError={(e) => {
                      e.currentTarget.src = getFlagPath('ww');
                    }}
                    unoptimized
                  />
                )}
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <h5 className="dp-cc-title min-w-0 text-[17px] 2cols:text-[22px] lg:text-2xl font-extrabold tracking-[-.022em] leading-tight line-clamp-2 text-balance">
                  {contestName} {contestYear}
                </h5>
                {description && (
                  <div className="dp-cc-desc flex-none">
                    <Tooltip
                      position="center"
                      className="!w-max !max-w-[min(300px,80vw)]"
                      classNameIcon="!mt-0 !w-4 !h-4 2cols:!w-[18px] 2cols:!h-[18px] !text-white/55 hover:!text-white/85 transition-colors"
                      content={
                        <p className="font-medium whitespace-pre-line break-words">
                          {description}
                        </p>
                      }
                    >
                      <span className="sr-only">
                        {t('common.description')}: {description}
                      </span>
                    </Tooltip>
                  </div>
                )}
              </div>
              <p className="dp-cc-meta flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-[12.5px] 2cols:text-[13px] font-semibold text-white/80">
                {/* A season's saved line says where it lives. */}
                {kind === 'real' ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Check
                      className="size-[15px] flex-none"
                      aria-hidden="true"
                    />
                    {t('firstVisit.setUpReal')}
                  </span>
                ) : kind === 'own' ? (
                  <>
                    <span>{t('firstVisit.yourVersion')}</span>
                    <button
                      type="button"
                      onClick={onBackToReal}
                      className="text-left font-extrabold text-white underline decoration-white/45 underline-offset-[3px] hover:decoration-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      {t('firstVisit.backToReal')}
                    </button>
                  </>
                ) : (
                  !inSeason && (
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      {where.icon}
                      {where.label}
                    </span>
                  )
                )}
                {seasonSavedLine ? (
                  <span
                    className={`inline-flex items-center gap-1.5 min-w-0 ${
                      seasonSavedLine.accent ? 'text-white' : 'text-white/60'
                    }`}
                  >
                    {seasonSavedLine.accent && (
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full bg-accent flex-none"
                      />
                    )}
                    <span className="truncate">{seasonSavedLine.text}</span>
                  </span>
                ) : hasUnsavedChanges ? (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-white">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-accent flex-none"
                    />
                    {t('setup.eventSetupModal.unsavedChanges')}
                  </span>
                ) : (
                  savedOn && (
                    <span className="whitespace-nowrap text-white/60">
                      {t('setup.eventSetupModal.contestSaved', {
                        date: savedOn,
                      })}
                    </span>
                  )
                )}
                {ownsOpenContest && (
                  <LineupStatusText contestId={activeContest?._id} />
                )}
              </p>
              <SeasonChangedLine />
              <NationalFinalRerunLine />
              <SeasonHintLine />
            </div>
          </div>

          <div className="dp-cc-tools">
            {calm && (
              <Button
                onClick={() => useFirstVisitStore.getState().openLineup()}
                variant="surface"
                size="md"
                Icon={<PencilLine className="dp-cc-calm-icon size-4" />}
                className={`dp-cc-calm ${TOOL_CLASS}`}
              >
                {t('firstVisit.changeLineup')}
              </Button>
            )}
            {!calm && (
              <>
                <Button
                  onClick={() => setSelectionMode(!selectionMode)}
                  variant="surface"
                  size="md"
                  title={t('setup.eventSetupModal.select')}
                  aria-label={t('setup.eventSetupModal.select')}
                  aria-pressed={selectionMode}
                  Icon={<CopyCheck className="size-[17px]" />}
                  className={`dp-cc-select ${TOOL_CLASS} ${
                    selectionMode ? 'is-on' : ''
                  }`}
                >
                  <span className="dp-cc-select-label">
                    {selectionMode
                      ? t('setup.eventSetupModal.selecting')
                      : t('setup.eventSetupModal.select')}
                  </span>
                </Button>
                {activeContest && (
                  <Button
                    onClick={onResetClick}
                    variant="surface"
                    size="md"
                    title={t('common.reset')}
                    aria-label={t('common.reset')}
                    Icon={<RestartIcon className="size-[17px]" />}
                    className={`dp-cc-secondary ${ICON_TOOL_CLASS}`}
                  />
                )}
                <Button
                  onClick={onReorderClick}
                  variant="surface"
                  size="md"
                  title={t('setup.eventSetupModal.reorderStages')}
                  aria-label={t('setup.eventSetupModal.reorderStages')}
                  Icon={<ArrowDownAndUpIcon className="size-[17px]" />}
                  className={`dp-cc-secondary ${ICON_TOOL_CLASS}`}
                />
                <Button
                  onClick={onAddStageClick}
                  variant="surface"
                  size="md"
                  title={t('setup.eventStageModal.addStage')}
                  aria-label={t('setup.eventStageModal.addStage')}
                  Icon={<ListPlusIcon className="size-[17px]" />}
                  className={`dp-cc-secondary ${ICON_TOOL_CLASS}`}
                />
                <span
                  aria-hidden="true"
                  className="dp-cc-divider w-px h-6 bg-[var(--hair-2)] mx-[3px]"
                />
              </>
            )}
            <span className="dp-cc-end">
              {!calm && (
                <DrawToggleButton className={`dp-cc-draw ${TOOL_CLASS}`} />
              )}
              {!inSeason && (
                <Button
                  onClick={onSaveClick}
                  variant="surfaceStrong"
                  size="md"
                  title={offline ? t('offline.needsConnection') : undefined}
                  Icon={<SaveIcon className="size-[17px]" />}
                  disabled={offline}
                  isLoading={isSaving}
                  className={TOOL_CLASS}
                >
                  {t('common.save')}
                </Button>
              )}
              <span ref={moreRef} className="dp-cc-more relative">
                <Button
                  variant="surface"
                  size="md"
                  onClick={(e) => {
                    const target = e.currentTarget;

                    setMoreAnchor((prev) => (prev ? null : target));
                  }}
                  title={t('common.more')}
                  aria-label={t('common.more')}
                  Icon={<MoreHorizontal className="size-[18px]" />}
                  className={ICON_TOOL_CLASS}
                />
                {drawInMenu && drawToggle.enabled && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-[7px] h-[7px] rounded-full bg-accent shadow-[0_0_0_2px_var(--p-800)]"
                  />
                )}
              </span>
            </span>
            <AnchoredMenu
              open={!!moreAnchor && moreItems.length > 0}
              anchor={moreAnchor}
              onClose={() => setMoreAnchor(null)}
              items={moreItems}
              placement="bottom-end"
              ariaLabel={t('common.more')}
            />
          </div>
        </div>
      </div>

      {saveDialogElement}
      {detailsDialog && (
        <DeviceDetailsDialog
          key={`details-${detailsDialog.key}`}
          isOpen={detailsDialog.open}
          onClose={() =>
            setDetailsDialog(
              (current) => current && { ...current, open: false },
            )
          }
          returnFocusTo={() => moreRef.current?.querySelector('button')}
        />
      )}
      {logoDialog && (
        <LogoDialog
          key={`logo-${logoDialog.key}`}
          isOpen={logoDialog.open}
          onClose={() =>
            setLogoDialog((current) => current && { ...current, open: false })
          }
        />
      )}
    </>
  );
};

export default ContestCard;
