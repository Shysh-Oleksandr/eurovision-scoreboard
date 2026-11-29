'use client';

import { BadgeCheck, Copy, ImageUp, ListOrdered, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useMemo, useRef, useState } from 'react';

import { useCalendarStore } from '../calendarStore';
import type { CalendarFormPrefill } from '../calendarStore';
import { HOUR_MS } from '../countdown';
import { countryTimeZone } from '../countryTimeZones';
import {
  allTimeZones,
  formatEventTime,
  utcToZoned,
  viewerTimeZone,
  zonedToUtc,
} from '../eventTime';
import { useCalendarActions } from '../useCalendar';
import { useEventText } from '../useEventText';

import { EventCard } from './CalendarRow';

import {
  useCalendarMatchesQuery,
  useSaveCalendarEventMutation,
} from '@/api/calendarEvents';
import { useMyContestsListQuery } from '@/api/contests';
import { useUploadEntryFlagMutation } from '@/api/entryFlags';
import Button from '@/components/common/Button';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import Modal from '@/components/common/Modal/Modal';
import { toast } from '@/helpers/toast';
import { useDebounce } from '@/hooks/useDebounce';
import { useImageUpload } from '@/hooks/useImageUpload';
import { useIsOffline } from '@/state/connectivityStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { getHostingCountryLogo, isCustomEntryCode } from '@/theme/hosting';
import type {
  CalendarEvent,
  CalendarEventInput,
  CalendarEventKind,
} from '@/types/calendarEvent';

interface Draft {
  name: string;
  kind: CalendarEventKind;
  flagCode: string;
  imageUrl: string;
  countryCode: string;
  date: string;
  time: string;
  noTime: boolean;
  timeZone: string;
  hasEnd: boolean;
  endDate: string;
  endTime: string;
  contestId: string;
  isPublic: boolean;
}

const draftFrom = (
  event: CalendarEvent | undefined,
  prefill: CalendarFormPrefill | undefined,
  homeCountry: string | undefined,
): Draft => {
  if (event) {
    const start = utcToZoned(event.startsAt, event.timeZone);
    const end = event.endsAt ? utcToZoned(event.endsAt, event.timeZone) : null;

    return {
      name: event.name,
      kind: event.kind,
      flagCode: event.flagCode ?? '',
      imageUrl: event.imageUrl ?? '',
      countryCode: event.imageUrl ? event.countryCode ?? '' : '',
      date: start.date,
      time: event.timeKnown ? start.time : '',
      noTime: !event.timeKnown,
      timeZone: event.timeZone,
      hasEnd: !!end,
      endDate: end?.date ?? '',
      endTime: end?.time ?? '',
      contestId: event.lineup?.contestId ?? '',
      isPublic: event.isPublic,
    };
  }
  const flagCode =
    (prefill?.flagCode && !isCustomEntryCode(prefill.flagCode)
      ? prefill.flagCode
      : undefined) ??
    homeCountry ??
    '';

  return {
    name: prefill?.name ?? '',
    kind: 'real',
    flagCode,
    imageUrl: '',
    countryCode: '',
    date: '',
    time: '',
    noTime: false,
    timeZone: countryTimeZone(flagCode) ?? viewerTimeZone(),
    hasEnd: false,
    endDate: '',
    endTime: '',
    contestId: prefill?.lineup?.contestId ?? '',
    isPublic: true,
  };
};

type FieldError = 'name' | 'date' | 'time' | 'past' | 'end' | 'flag';

const validate = (draft: Draft, editing: boolean): FieldError | null => {
  if (!draft.name.trim()) return 'name';
  if (!draft.flagCode && !draft.imageUrl) return 'flag';
  if (!draft.date) return 'date';
  if (!draft.noTime && !draft.time) return 'time';
  const start = zonedToUtc(
    draft.date,
    draft.noTime ? null : draft.time,
    draft.timeZone,
  );
  const until = start.getTime() + (draft.noTime ? 24 : 3) * HOUR_MS;

  if (!editing && !draft.hasEnd && until <= Date.now()) return 'past';
  if (draft.hasEnd) {
    if (!draft.endDate || !draft.endTime) return 'end';
    const end = zonedToUtc(draft.endDate, draft.endTime, draft.timeZone);

    if (end.getTime() <= start.getTime()) return 'end';
  }

  return null;
};

/**
 * A new event, or an edit of one (`.scratch/calendar/spec.md`): the event as
 * the row will draw it on top, the fields under it, and matches already in
 * Community while the name is typed.
 */
const EventFormModal: React.FC = () => {
  const form = useCalendarStore((s) => s.form);
  const closeForm = useCalendarStore((s) => s.closeForm);

  return (
    <Modal
      isOpen={!!form}
      onClose={closeForm}
      unstyledSurface
      fullScreenOnPhone
      containerClassName="dp-flat dp-lib-surface 2cols:!w-[min(100%,600px)] 2cols:!rounded-2xl"
      contentClassName="!p-0 !overflow-hidden flex flex-col 2cols:!max-h-[calc(100dvh-80px)]"
      overlayClassName="!z-[1003]"
    >
      {form && (
        <EventForm
          key={form.event?._id ?? 'new'}
          event={form.event}
          prefill={form.prefill}
          onClose={closeForm}
        />
      )}
    </Modal>
  );
};

const EventForm: React.FC<{
  event?: CalendarEvent;
  prefill?: CalendarFormPrefill;
  onClose: () => void;
}> = ({ event, prefill, onClose }) => {
  const t = useTranslations('calendar.form');
  const tc = useTranslations('calendar');
  const titleId = useId();
  const user = useAuthStore((s) => s.user);
  const offline = useIsOffline();
  const text = useEventText();
  const getAllCountries = useCountriesStore((s) => s.getAllCountries);
  const white = useGeneralStore((s) => s.settings.shouldUse2026WhiteHeartFlags);
  const showEvent = useCalendarStore((s) => s.showEvent);
  const actions = useCalendarActions();
  const save = useSaveCalendarEventMutation();
  const upload = useUploadEntryFlagMutation();
  const image = useImageUpload({ maxSizeInMB: 0.5 });
  const fileRef = useRef<HTMLInputElement>(null);
  const editing = !!event;

  const homeCountry =
    user?.country && !isCustomEntryCode(user.country)
      ? user.country
      : undefined;
  const [draft, setDraft] = useState<Draft>(() =>
    draftFrom(event, prefill, homeCountry),
  );
  const [showErrors, setShowErrors] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const countries = useMemo(
    () =>
      getAllCountries(false).map((country) => {
        const { logo, isExisting } = getHostingCountryLogo(
          country,
          true,
          white,
        );

        return {
          label: country.name,
          value: country.code,
          imageUrl: logo,
          isExisting,
        };
      }),
    [getAllCountries, white],
  );
  const zones = useMemo(() => {
    const list = allTimeZones();

    // Intl may list an older alias ("Europe/Kiev"): keep the picked zone listed.
    if (!list.includes(draft.timeZone)) list.unshift(draft.timeZone);

    return list.map((z) => ({ value: z, label: z.replace(/_/g, ' ') }));
  }, [draft.timeZone]);

  // A new flag brings its country's zone, until the zone is picked by hand.
  const zoneTouched = useRef(editing);
  const pickFlag = (code: string) => {
    set({
      flagCode: code,
      imageUrl: '',
      ...(zoneTouched.current
        ? {}
        : { timeZone: countryTimeZone(code) ?? draft.timeZone }),
    });
  };

  const error = validate(draft, editing);
  const startIso = useMemo(() => {
    if (!draft.date || (!draft.noTime && !draft.time)) return null;
    try {
      return zonedToUtc(
        draft.date,
        draft.noTime ? null : draft.time,
        draft.timeZone,
      ).toISOString();
    } catch {
      return null;
    }
  }, [draft.date, draft.time, draft.noTime, draft.timeZone]);

  const countryCode =
    draft.kind === 'real'
      ? draft.flagCode || draft.countryCode || undefined
      : undefined;
  // Matches show while the name is typed, before a date is picked; the date
  // narrows them to three days around it.
  const typedName = useDebounce(draft.name, 300);
  const matches = useCalendarMatchesQuery({
    name: typedName,
    startsAt: startIso,
    countryCode,
    enabled: !editing && !offline,
  });

  const contests = useMyContestsListQuery({
    limit: 50,
    enabled: !!user,
  });
  const publicContests = (contests.data?.contests ?? []).filter(
    (c) => c.isPublic,
  );

  // The preview: the event as the row draws it.
  const preview = useMemo<CalendarEvent>(() => {
    const startsAt =
      startIso ?? new Date(Date.now() + 30 * 86_400_000).toISOString();

    return {
      _id: event?._id ?? 'preview',
      userId: user?._id ?? '',
      name: draft.name.trim() || t('namePlaceholder'),
      kind: draft.kind,
      flagCode: draft.imageUrl ? undefined : draft.flagCode || 'WW',
      imageUrl: draft.imageUrl || undefined,
      startsAt,
      timeKnown: !draft.noTime,
      timeZone: draft.timeZone,
      until: new Date(
        new Date(startsAt).getTime() + (draft.noTime ? 24 : 3) * HOUR_MS,
      ).toISOString(),
      isPublic: draft.isPublic,
      isOfficial: false,
      pinByDefault: false,
      saves: 0,
      createdAt: '',
      updatedAt: '',
    };
  }, [draft, startIso, event?._id, user?._id, t]);

  const onPickImage = async (file: File | null) => {
    if (!file) return;
    const { isValid, error: imageError } = await image.validateAndSetFile(file);

    if (!isValid) {
      if (imageError) toast.error(imageError);

      return;
    }
    try {
      const flag = await upload.mutateAsync(file);

      set({ imageUrl: flag.url, flagCode: '' });
    } catch {
      toast.error(t('uploadFailed'));
    } finally {
      image.clear();
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const submit = async () => {
    setShowErrors(true);
    if (error || offline) return;
    const input: CalendarEventInput = {
      name: draft.name.trim(),
      kind: draft.kind,
      flagCode: draft.imageUrl ? null : draft.flagCode,
      imageUrl: draft.imageUrl || null,
      countryCode:
        draft.kind === 'real' && draft.imageUrl
          ? draft.countryCode || null
          : null,
      startsAt: startIso as string,
      timeKnown: !draft.noTime,
      timeZone: draft.timeZone,
      endsAt: draft.hasEnd
        ? zonedToUtc(draft.endDate, draft.endTime, draft.timeZone).toISOString()
        : null,
      lineup: draft.contestId ? { contestId: draft.contestId } : null,
      isPublic: draft.isPublic,
    };

    try {
      const saved = await save.mutateAsync({ id: event?._id, input });

      toast.success(editing ? t('updated') : t('created'));
      onClose();
      showEvent(saved);
    } catch (e) {
      const code = (e as { response?: { data?: { code?: string } } })?.response
        ?.data?.code;

      toast.error(
        code === 'event_daily_limit'
          ? t('dailyLimit')
          : code === 'event_limit'
          ? t('accountLimit')
          : t('saveFailed'),
      );
    }
  };

  const errorText: Record<FieldError, string> = {
    name: t('errorName'),
    date: t('errorDate'),
    time: t('errorTime'),
    past: t('errorPast'),
    end: t('errorEnd'),
    flag: t('errorFlag'),
  };
  const shownError = showErrors ? error : null;
  const ownTime =
    startIso && !draft.noTime && draft.timeZone !== text.zone
      ? formatEventTime(startIso, text.lang, text.zone)
      : null;

  return (
    <>
      <div className="flex h-[56px] flex-none items-center gap-4 border-b border-white/10 pl-4 pr-1.5 2cols:h-[62px] 2cols:border-0 2cols:pl-[22px] 2cols:pr-3">
        <h2
          id={titleId}
          className="min-w-0 truncate text-[19px] font-extrabold tracking-[-0.024em] 2cols:text-[20px]"
        >
          {editing ? t('editTitle') : t('newTitle')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('cancel')}
          className="ml-auto grid size-11 flex-none place-items-center rounded-xl text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
        >
          <X className="size-[22px]" aria-hidden="true" />
        </button>
      </div>

      {/* Not a <form>: its buttons would submit it. Enter in a field saves. */}
      <div
        role="group"
        className="narrow-scrollbar flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-3 pb-5 pt-3.5 2cols:px-[22px] 2cols:pt-1.5"
        aria-labelledby={titleId}
        onKeyDown={(e) => {
          const target = e.target as HTMLElement;

          if (
            e.key === 'Enter' &&
            target instanceof HTMLInputElement &&
            ['text', 'date', 'time'].includes(target.type)
          ) {
            e.preventDefault();
            void submit();
          }
        }}
      >
        <div className="dp-cal-preview flex items-center gap-3.5 p-3 2cols:p-3.5">
          <div className="pointer-events-none" aria-hidden="true">
            <EventCard
              item={{ event: preview, source: 'saved', live: false }}
              now={Date.now()}
              onOpen={() => undefined}
            />
          </div>
          <p className="hidden text-[12.5px] font-semibold leading-[1.4] text-white/55 2cols:block">
            {t('previewNote')}
          </p>
        </div>

        {editing && event?.isOfficial && (
          <p className="flex gap-2 text-[12.5px] font-semibold leading-[1.45] text-white/70">
            <BadgeCheck
              className="mt-0.5 size-4 flex-none text-accent"
              aria-hidden="true"
            />
            {t('officialWarning')}
          </p>
        )}

        <div>
          <Field label={t('name')} error={shownError === 'name'}>
            <input
              value={draft.name}
              onChange={(e) => set({ name: e.target.value })}
              maxLength={100}
              placeholder={t('namePlaceholder')}
              className="w-full bg-transparent text-[16px] font-bold outline-none placeholder:font-semibold placeholder:text-white/40"
              autoFocus={!editing}
            />
          </Field>
          {shownError === 'name' && <ErrorLine text={errorText.name} />}
          {!editing && (matches.data?.length ?? 0) > 0 && (
            <div className="dp-cal-matches mt-2 px-3 pb-3 pt-2.5">
              <p className="flex items-center gap-[7px] text-[13px] font-bold text-white/70">
                <Copy className="size-4 text-accent" aria-hidden="true" />
                {t('matchesTitle')}
              </p>
              {matches.data!.map((match) => {
                const date = text.cardWhen(match, Date.now());
                const already = actions.isSaved(match._id);

                return (
                  <div
                    key={match._id}
                    className="grid grid-cols-[27px_minmax(0,1fr)_auto] items-center gap-[11px] border-t border-white/10 py-2.5 first-of-type:border-0"
                  >
                    <img
                      src={
                        match.imageUrl ??
                        getHostingCountryLogo(
                          match.flagCode ?? null,
                          true,
                          white,
                        ).logo
                      }
                      alt=""
                      className="size-7 object-contain"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-extrabold tracking-[-0.01em]">
                        {match.name}
                      </p>
                      <p className="mt-[3px] truncate text-[12.5px] font-semibold text-white/55">
                        {match.isOfficial
                          ? t('matchOfficial', { date, count: match.saves })
                          : t('matchBy', {
                              date,
                              username: match.creator?.username ?? '',
                              count: match.saves,
                            })}
                      </p>
                    </div>
                    <Button
                      variant="surface"
                      size="sm"
                      className={already ? 'is-on' : ''}
                      disabled={already}
                      onClick={async () => {
                        await actions.toggleSave(match, false);
                        onClose();
                        showEvent(match);
                      }}
                    >
                      {already ? t('savedThisOne') : t('saveThisOne')}
                    </Button>
                  </div>
                );
              })}
              <p className="mt-1 text-[12.5px] font-semibold leading-[1.45] text-white/55">
                {t('matchesFoot')}
              </p>
            </div>
          )}
        </div>

        <div>
          <p className="mb-2 text-[13px] font-bold text-white/70">
            {t('kind')}
          </p>
          <Segmented
            value={draft.kind}
            options={[
              { value: 'real', label: t('real') },
              { value: 'fictional', label: t('fictional') },
            ]}
            onChange={(kind) => set({ kind: kind as CalendarEventKind })}
          />
          <p className="mt-1.5 text-[12.5px] font-semibold leading-[1.45] text-white/55">
            {t('kindHint')}
          </p>
        </div>

        <div>
          <div className="flex flex-wrap items-stretch gap-2">
            {draft.imageUrl ? (
              <div className="dp-cal-field flex min-h-[58px] flex-1 items-center gap-3 px-3.5">
                <img
                  src={draft.imageUrl}
                  alt=""
                  className="size-7 rounded-md object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11.5px] font-semibold text-white/55">
                    {t('image')}
                  </span>
                  <span className="block truncate text-[15px] font-bold">
                    {draft.imageUrl.split('/').pop()}
                  </span>
                </span>
              </div>
            ) : (
              <div className="min-w-[220px] flex-1">
                <CustomSelect
                  options={countries}
                  value={draft.flagCode}
                  onChange={pickFlag}
                  id="calendar-event-flag"
                  caption={t('flag')}
                  variant="combo"
                  selectClassName="dp-field !h-[58px] rounded-xl"
                  className="w-full"
                  getImageClassName={(option) =>
                    option.isExisting ? 'w-7 h-7 !object-contain' : 'w-7 h-5'
                  }
                />
              </div>
            )}
            {draft.imageUrl ? (
              <Button
                variant="surface"
                size="lg"
                className="dp-act--quiet"
                onClick={() => set({ imageUrl: '', countryCode: '' })}
              >
                {t('useFlag')}
              </Button>
            ) : (
              <Button
                variant="surface"
                size="lg"
                className="dp-act--quiet"
                disabled={upload.isPending || offline}
                Icon={<ImageUp className="size-[18px]" aria-hidden="true" />}
                onClick={() => fileRef.current?.click()}
              >
                {upload.isPending ? t('uploading') : t('uploadImage')}
              </Button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => void onPickImage(e.target.files?.[0] ?? null)}
            />
          </div>
          {shownError === 'flag' && <ErrorLine text={errorText.flag} />}
          {draft.imageUrl && draft.kind === 'real' && (
            <div className="mt-2">
              <CustomSelect
                options={[{ label: t('noCountry'), value: '' }, ...countries]}
                value={draft.countryCode}
                onChange={(code) =>
                  set({
                    countryCode: code,
                    ...(zoneTouched.current || !code
                      ? {}
                      : { timeZone: countryTimeZone(code) ?? draft.timeZone }),
                  })
                }
                id="calendar-event-country"
                caption={t('country')}
                variant="combo"
                selectClassName="dp-field !h-[58px] rounded-xl"
                className="w-full"
                getImageClassName={(option) =>
                  option.isExisting ? 'w-7 h-7 !object-contain' : 'w-7 h-5'
                }
              />
              <p className="mt-1.5 text-[12.5px] font-semibold text-white/55">
                {t('countryHint')}
              </p>
            </div>
          )}
        </div>

        <div>
          <div className="grid grid-cols-[1.4fr_1fr] gap-2">
            <Field
              label={t('date')}
              error={shownError === 'date' || shownError === 'past'}
            >
              <input
                type="date"
                value={draft.date}
                onChange={(e) => set({ date: e.target.value })}
                className="w-full bg-transparent text-[16px] font-bold outline-none"
              />
            </Field>
            {!draft.noTime && (
              <Field label={t('time')} error={shownError === 'time'}>
                <input
                  type="time"
                  value={draft.time}
                  onChange={(e) => set({ time: e.target.value })}
                  className="w-full bg-transparent text-[16px] font-bold outline-none"
                />
              </Field>
            )}
          </div>
          <Check
            checked={draft.noTime}
            onChange={(noTime) =>
              set({ noTime, hasEnd: noTime ? false : draft.hasEnd })
            }
            label={t('noTime')}
          />
          {(shownError === 'date' ||
            shownError === 'time' ||
            shownError === 'past') && (
            <ErrorLine text={errorText[shownError]} />
          )}
        </div>

        <div>
          <CustomSelect
            options={zones}
            value={draft.timeZone}
            onChange={(timeZone) => {
              zoneTouched.current = true;
              set({ timeZone });
            }}
            id="calendar-event-zone"
            caption={t('timeZone')}
            withIndicator={false}
            variant="combo"
            selectClassName="dp-field !h-[58px] rounded-xl"
            className="w-full"
          />
          <p className="mt-1.5 text-[12.5px] font-semibold text-white/55">
            {ownTime
              ? t('timeZoneHint', { time: ownTime })
              : t('timeZoneHintSame')}
          </p>
        </div>

        {!draft.noTime && (
          <div>
            <Check
              checked={draft.hasEnd}
              onChange={(hasEnd) =>
                set({
                  hasEnd,
                  endDate:
                    hasEnd && !draft.endDate ? draft.date : draft.endDate,
                })
              }
              label={t('hasEnd')}
            />
            {draft.hasEnd ? (
              <div className="mt-2 grid grid-cols-[1.4fr_1fr] gap-2">
                <Field label={t('endDate')} error={shownError === 'end'}>
                  <input
                    type="date"
                    value={draft.endDate}
                    onChange={(e) => set({ endDate: e.target.value })}
                    className="w-full bg-transparent text-[16px] font-bold outline-none"
                  />
                </Field>
                <Field label={t('endTime')} error={shownError === 'end'}>
                  <input
                    type="time"
                    value={draft.endTime}
                    onChange={(e) => set({ endTime: e.target.value })}
                    className="w-full bg-transparent text-[16px] font-bold outline-none"
                  />
                </Field>
              </div>
            ) : (
              <p className="mt-1.5 text-[12.5px] font-semibold text-white/55">
                {t('endHint')}
              </p>
            )}
            {shownError === 'end' && <ErrorLine text={errorText.end} />}
          </div>
        )}

        <div>
          {publicContests.length === 0 && !draft.contestId ? (
            <p className="flex items-start gap-2 text-[12.5px] font-semibold leading-[1.45] text-white/55">
              <ListOrdered
                className="mt-0.5 size-4 flex-none"
                aria-hidden="true"
              />
              {t('noPublicContests')}
            </p>
          ) : (
            <>
              <CustomSelect
                options={[
                  { value: '', label: t('noLineup') },
                  ...publicContests.map((c) => ({
                    value: c._id,
                    label: c.year ? `${c.name} ${c.year}` : c.name,
                  })),
                ]}
                value={draft.contestId}
                onChange={(contestId) => set({ contestId })}
                id="calendar-event-lineup"
                caption={t('lineup')}
                withIndicator={false}
                variant="combo"
                selectClassName="dp-field !h-[58px] rounded-xl"
                className="w-full"
              />
              <p className="mt-1.5 text-[12.5px] font-semibold text-white/55">
                {t('lineupHint')}
              </p>
            </>
          )}
        </div>

        <div>
          <p className="mb-2 text-[13px] font-bold text-white/70">
            {t('visibility')}
          </p>
          <Segmented
            value={draft.isPublic ? 'public' : 'private'}
            options={[
              { value: 'public', label: t('public') },
              { value: 'private', label: t('private') },
            ]}
            onChange={(v) => set({ isPublic: v === 'public' })}
          />
          <p className="mt-1.5 text-[12.5px] font-semibold text-white/55">
            {draft.isPublic ? t('publicHint') : t('privateHint')}
          </p>
        </div>
      </div>

      <div className="dp-lib-foot flex flex-none items-center gap-2 px-3 pb-[calc(12px+var(--modal-safe-bottom,0px))] pt-3 2cols:px-[22px] 2cols:pb-3.5">
        <div className="hidden 2cols:ml-auto 2cols:block">
          <Button
            variant="surface"
            size="lg"
            className="dp-act--quiet"
            onClick={onClose}
          >
            {t('cancel')}
          </Button>
        </div>
        <Button
          variant="cta"
          size="lg"
          className="flex-1 2cols:min-w-[200px] 2cols:flex-none"
          onClick={() => void submit()}
          disabled={save.isPending || offline}
          title={offline ? tc('needsConnection') : undefined}
        >
          {save.isPending ? t('saving') : t('save')}
        </Button>
      </div>
    </>
  );
};

const Field: React.FC<{
  label: string;
  error?: boolean;
  children: React.ReactNode;
}> = ({ label, error, children }) => (
  <label
    className={`dp-cal-field flex min-h-[58px] flex-col justify-center px-3.5 py-2 ${
      error ? '!border-[#ff5d70]' : ''
    }`}
  >
    <span className="text-[11.5px] font-semibold text-white/55">{label}</span>
    <span className="mt-0.5 block">{children}</span>
  </label>
);

const ErrorLine: React.FC<{ text: string }> = ({ text }) => (
  <p role="alert" className="mt-1.5 text-[12.5px] font-semibold text-[#ff9aa6]">
    {text}
  </p>
);

const Check: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <label className="mt-2.5 flex cursor-pointer items-center gap-2.5 text-[13.5px] font-bold text-white/70">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="dp-sim-check size-5"
    />
    {label}
  </label>
);

const Segmented: React.FC<{
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}> = ({ value, options, onChange }) => (
  <div role="radiogroup" className="dp-sim-seg flex gap-0.5 rounded-xl p-[3px]">
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        role="radio"
        aria-checked={option.value === value}
        onClick={() => onChange(option.value)}
        className={`h-[38px] min-w-0 flex-1 truncate rounded-[9px] px-3 text-[13.5px] font-bold transition-colors ${
          option.value === value
            ? 'is-on text-white'
            : 'text-white/70 hover:text-white'
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
);

export default EventFormModal;
