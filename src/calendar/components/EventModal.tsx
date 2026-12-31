'use client';

import {
  BadgeCheck,
  Bookmark,
  Check,
  Copy,
  EyeOff,
  Eye,
  Flag,
  Globe,
  Lock,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Share,
  Trash2,
  User,
  Wand2,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useMemo, useRef, useState } from 'react';

import { useCalendarStore } from '../calendarStore';
import { useCalendarActions } from '../useCalendar';
import { useEventText } from '../useEventText';

import EventCountdown from './EventCountdown';
import { eventWindowImage } from './EventFlag';
import EventLineup from './EventLineup';

import {
  useCalendarEventQuery,
  useCalendarEventsStateQuery,
  useDeleteCalendarEventMutation,
  useSetOfficialMutation,
} from '@/api/calendarEvents';
import AnchoredMenu, {
  AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';
import { useHandleShare } from '@/components/setup/hooks/useHandleShare';
import { buildShareUrl } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useIsOffline } from '@/state/connectivityStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { openReportDialog } from '@/state/reportDialogStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { CalendarEvent } from '@/types/calendarEvent';
import type { Contest } from '@/types/contest';
import type { ContestSnapshot } from '@/types/contestSnapshot';

/**
 * An event (`.scratch/calendar/spec.md`): built like the spokesperson's
 * window, the flag full-bleed over a flat caption bar, then the countdown.
 * With a lineup, the lineup and Simulate take a column beside it (under it
 * on phones). Admins get a dashed strip with the Official toggles.
 */
const EventModal: React.FC = () => {
  const shown = useCalendarStore((s) => s.shownEvent);
  const closeEvent = useCalendarStore((s) => s.closeEvent);
  const query = useCalendarEventQuery(shown?.id ?? null, shown?.initial);

  return (
    <Modal
      isOpen={!!shown}
      onClose={closeEvent}
      unstyledSurface
      fullScreenOnPhone
      containerClassName={`dp-flat dp-lib-surface 2cols:!rounded-2xl ${
        query.data?.lineup
          ? '2cols:!w-[min(100%,760px)]'
          : '2cols:!w-[min(100%,460px)]'
      }`}
      contentClassName="!p-0 !overflow-hidden flex flex-col"
      overlayClassName="!z-[1002]"
    >
      {query.data ? (
        <EventView event={query.data} onClose={closeEvent} />
      ) : (
        <EventNotice
          state={query.isError ? 'error' : 'loading'}
          notFound={
            (query.error as { response?: { status?: number } } | null)?.response
              ?.status === 404
          }
          onClose={closeEvent}
        />
      )}
    </Modal>
  );
};

const EventNotice: React.FC<{
  state: 'loading' | 'error';
  notFound: boolean;
  onClose: () => void;
}> = ({ state, notFound, onClose }) => {
  const t = useTranslations('calendar.view');
  const tc = useTranslations('common');

  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center gap-4 p-8 text-center">
      {state === 'error' && (
        <p className="text-[14px] font-semibold text-white/75">
          {notFound ? t('notFound') : t('loadFailed')}
        </p>
      )}
      <Button variant="surface" size="lg" onClick={onClose}>
        {tc('close')}
      </Button>
    </div>
  );
};

const EventView: React.FC<{ event: CalendarEvent; onClose: () => void }> = ({
  event,
  onClose,
}) => {
  const t = useTranslations('calendar');
  const tc = useTranslations('common');
  const titleId = useId();
  const text = useEventText();
  const user = useAuthStore((s) => s.user);
  const offline = useIsOffline();
  const actions = useCalendarActions();
  const savedState = useCalendarEventsStateQuery([event._id], !!user);
  const openForm = useCalendarStore((s) => s.openForm);
  const closeLibrary = useCalendarStore((s) => s.closeLibrary);
  const setContestToLoad = useGeneralStore((s) => s.setContestToLoad);
  const setSelectedProfileUser = useGeneralStore(
    (s) => s.setSelectedProfileUser,
  );
  const getAllCountries = useCountriesStore((s) => s.getAllCountries);
  const handleShare = useHandleShare();
  const { confirm } = useConfirmation();
  const deleteMutation = useDeleteCalendarEventMutation();
  const officialMutation = useSetOfficialMutation();
  const moreRef = useRef<HTMLSpanElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const isOwn = !!user && user._id === event.userId;
  const saved = user
    ? savedState.data?.savedIds.includes(event._id) ??
      actions.isSaved(event._id)
    : actions.isSaved(event._id);
  const pinned = actions.isPinned(event._id);
  const hidden = actions.isHidden(event._id);
  const countryName = useMemo(
    () =>
      event.countryCode
        ? getAllCountries(false).find((c) => c.code === event.countryCode)?.name
        : undefined,
    [event.countryCode, getAllCountries],
  );
  const shareUrl = () => buildShareUrl({ event: event._id });

  const simulate = (contest: unknown, snapshot: ContestSnapshot) => {
    const loaded = contest as Contest;

    onClose();
    closeLibrary();
    setContestToLoad({ contest: loaded, snapshot });
  };

  const remove = () =>
    confirm({
      key: 'delete-calendar-event',
      title: t('view.deleteTitle'),
      description: t('view.deleteText'),
      type: 'danger',
      confirmText: t('view.delete'),
      onConfirm: async () => {
        await deleteMutation.mutateAsync(event._id);
        toast.success(t('view.deleted'));
        onClose();
      },
    });

  const menuItems: AnchoredMenuEntry[] = [
    {
      label: t('view.copyLink'),
      icon: <Copy className="size-4" />,
      onClick: () => {
        void navigator.clipboard?.writeText(shareUrl());
        toast.success(t('view.linkCopied'));
      },
    },
    ...(event.isOfficial && !saved
      ? [
          {
            label: hidden ? t('view.unhide') : t('view.hide'),
            icon: hidden ? (
              <Eye className="size-4" />
            ) : (
              <EyeOff className="size-4" />
            ),
            onClick: () =>
              hidden ? actions.unhide(event._id) : actions.hide(event._id),
          },
        ]
      : []),
    ...(isOwn
      ? [
          {
            label: t('view.edit'),
            icon: <Pencil className="size-4" />,
            onClick: () => openForm({ event }),
            disabled: offline,
          },
          'hr' as const,
          {
            label: t('view.delete'),
            icon: <Trash2 className="size-4" />,
            onClick: remove,
            variant: 'danger' as const,
            disabled: offline,
          },
        ]
      : user
      ? [
          'hr' as const,
          {
            label: t('view.report'),
            icon: <Flag className="size-4" />,
            onClick: () =>
              openReportDialog({
                type: 'event',
                id: event._id,
                name: event.name,
                creator: event.creator,
              }),
          },
        ]
      : []),
  ];

  const kindLine = event.isOfficial ? (
    <>
      <BadgeCheck
        className="size-[17px] flex-none text-accent"
        aria-hidden="true"
      />
      <span>
        <b className="font-bold text-white">{t('view.official')}</b>,{' '}
        {t('view.officialReal')}
      </span>
    </>
  ) : event.kind === 'fictional' ? (
    <>
      <Wand2
        className="size-[17px] flex-none text-white/55"
        aria-hidden="true"
      />
      <span>{t('view.fictional')}</span>
    </>
  ) : (
    <>
      <Globe
        className="size-[17px] flex-none text-white/55"
        aria-hidden="true"
      />
      <span>{t('view.real')}</span>
    </>
  );

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col overflow-y-auto narrow-scrollbar ${
        event.lineup
          ? '2cols:grid 2cols:grid-cols-[400px_minmax(0,1fr)] 2cols:overflow-hidden'
          : ''
      }`}
      aria-labelledby={titleId}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={tc('close')}
        className="absolute right-3 top-3 z-10 grid size-10 place-items-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <X className="size-5" aria-hidden="true" />
      </button>

      <div
        className={`flex flex-col 2cols:min-h-0 2cols:overflow-y-auto narrow-scrollbar ${
          event.lineup ? 'flex-none' : 'flex-1'
        }`}
      >
        <div className="dp-cal-window h-[230px] flex-none 2cols:h-[200px]">
          <img src={eventWindowImage(event)} alt="" />
        </div>
        <div className="dp-cal-caption flex-none px-4 pb-3.5 pt-3 2cols:px-5">
          <h2
            id={titleId}
            className="text-[19px] font-extrabold leading-[1.25] tracking-[-0.02em] text-balance 2cols:text-[20px]"
          >
            {event.name}
          </h2>
          <p className="mt-[3px] text-[13px] font-semibold text-white/70">
            {countryName ? `${countryName}, ` : ''}
            {text.longWhen(event)}
          </p>
        </div>

        {/* Phones without a lineup: the countdown takes the free height. */}
        <div
          className={
            event.lineup
              ? undefined
              : 'flex flex-1 flex-col justify-center 2cols:flex-none'
          }
        >
          <EventCountdown event={event} />
        </div>

        <div className="flex flex-col gap-[9px] border-t border-white/10 px-4 py-3.5 text-[13px] font-semibold text-white/70 2cols:px-5">
          <p className="flex items-center gap-2.5">{kindLine}</p>
          {!event.isPublic && (
            <p className="flex items-center gap-2.5">
              <Lock
                className="size-[17px] flex-none text-white/55"
                aria-hidden="true"
              />
              {t('view.private')}
            </p>
          )}
          {event.creator && (
            <p className="flex items-center gap-2.5">
              <User
                className="size-[17px] flex-none text-white/55"
                aria-hidden="true"
              />
              <span>
                {t.rich('view.addedBy', {
                  username: event.creator.username,
                  count: event.saves,
                  user: (chunks) => (
                    <button
                      type="button"
                      className="dp-lib-link -my-1 rounded-md py-1 font-bold"
                      onClick={() =>
                        event.creator && setSelectedProfileUser(event.creator)
                      }
                    >
                      {chunks}
                    </button>
                  ),
                })}
              </span>
            </p>
          )}
        </div>

        {user?.isAdmin && (
          <AdminStrip event={event} mutation={officialMutation} />
        )}

        <div className="mt-auto flex flex-none gap-2 border-t border-white/10 bg-p-900 px-3 pb-[calc(12px+var(--modal-safe-bottom,0px))] pt-3 2cols:border-0 2cols:bg-transparent 2cols:px-5 2cols:pb-5 2cols:pt-1">
          {!saved && !event.lineup ? (
            <Button
              variant="cta"
              size="lg"
              className="flex-1"
              Icon={<Bookmark className="size-[19px]" aria-hidden="true" />}
              onClick={() => actions.toggleSave(event, false)}
              disabled={actions.busy}
            >
              {t('view.save')}
            </Button>
          ) : (
            <Button
              variant="surface"
              size="lg"
              className={`flex-1 ${saved ? 'is-on' : ''}`}
              aria-pressed={saved}
              Icon={
                saved ? (
                  <Check className="size-[18px]" aria-hidden="true" />
                ) : (
                  <Bookmark className="size-[18px]" aria-hidden="true" />
                )
              }
              onClick={() => actions.toggleSave(event, saved)}
              disabled={actions.busy}
            >
              {saved ? t('view.saved') : t('view.save')}
            </Button>
          )}
          <Button
            variant="surface"
            size="lg"
            className={`!w-[46px] !px-0 ${pinned ? 'is-on' : ''}`}
            aria-label={pinned ? t('view.unpin') : t('view.pin')}
            aria-pressed={pinned}
            title={pinned ? t('view.unpin') : t('view.pin')}
            onClick={() => actions.togglePin(event, saved)}
            Icon={
              pinned ? (
                <PinOff className="size-5" aria-hidden="true" />
              ) : (
                <Pin className="size-5" aria-hidden="true" />
              )
            }
          />
          <Button
            variant="surface"
            size="lg"
            className="!w-[46px] !px-0"
            aria-label={t('view.share')}
            title={t('view.share')}
            onClick={() => handleShare('event', event._id, event.name)}
            Icon={<Share className="size-5" aria-hidden="true" />}
          />
          <span ref={moreRef} className="flex">
            <Button
              variant="surface"
              size="lg"
              className="!w-[46px] !px-0"
              aria-label={t('view.more')}
              title={t('view.more')}
              onClick={() => setMenuOpen((v) => !v)}
              Icon={<MoreHorizontal className="size-5" aria-hidden="true" />}
            />
          </span>
          <AnchoredMenu
            open={menuOpen}
            anchor={moreRef.current}
            onClose={() => setMenuOpen(false)}
            items={menuItems}
            placement="top-end"
            minWidth={220}
          />
        </div>
      </div>

      {event.lineup && (
        // Wide: the column takes the event's height and scrolls the list
        // inside it, so a long lineup never makes the modal taller.
        <div className="relative flex min-h-[320px] flex-col border-t border-white/10 2cols:min-h-0 2cols:border-l 2cols:border-t-0">
          <div className="flex flex-1 flex-col 2cols:absolute 2cols:inset-0">
            <EventLineup event={event} onSimulate={simulate} />
          </div>
        </div>
      )}
    </div>
  );
};

const AdminStrip: React.FC<{
  event: CalendarEvent;
  mutation: ReturnType<typeof useSetOfficialMutation>;
}> = ({ event, mutation }) => {
  const t = useTranslations('calendar.view');
  const canBeOfficial = event.kind === 'real' && event.isPublic;
  const run = (isOfficial: boolean, pinByDefault?: boolean) =>
    mutation.mutate(
      { id: event._id, isOfficial, pinByDefault },
      { onError: () => toast.error(t('officialOnlyReal')) },
    );

  return (
    <div className="dp-cal-admin mx-3 mb-3 flex flex-wrap items-center gap-2 px-3 py-2 text-[12.5px] font-semibold text-white/55 2cols:mx-5">
      <span className="mr-auto">
        {event.lostOfficialReason && !event.isOfficial
          ? t(`lostOfficial.${event.lostOfficialReason}`)
          : t('adminOnly')}
      </span>
      {event.isOfficial && (
        <button
          type="button"
          className="dp-cal-toggle inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-extrabold"
          aria-pressed={event.pinByDefault}
          onClick={() => run(true, !event.pinByDefault)}
          disabled={mutation.isPending}
        >
          <Pin className="size-4" aria-hidden="true" />
          {t('pinForEveryone')}
        </button>
      )}
      <button
        type="button"
        className="dp-cal-toggle inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-extrabold"
        aria-pressed={event.isOfficial}
        onClick={() => run(!event.isOfficial)}
        disabled={mutation.isPending || (!event.isOfficial && !canBeOfficial)}
        title={canBeOfficial ? undefined : t('officialOnlyReal')}
      >
        <BadgeCheck className="size-4" aria-hidden="true" />
        {event.isOfficial ? t('officialOn') : t('markOfficial')}
      </button>
    </div>
  );
};

export default EventModal;
