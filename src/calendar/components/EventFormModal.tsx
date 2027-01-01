'use client';

import { BadgeCheck, Copy, ImageUp, ListOrdered } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useRef, useState } from 'react';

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
import { Checkbox } from '@/components/common/Checkbox';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import {
  FieldError as ErrorLine,
  FieldHint,
  TextField,
} from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import Segmented from '@/components/common/Segmented';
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

  if (!form) return null;

  return (
    <EventForm
      key={form.event?._id ?? 'new'}
      event={form.event}
      prefill={form.prefill}
      onClose={closeForm}
    />
  );
};

const EventForm: React.FC<{
  event?: CalendarEvent;
  prefill?: CalendarFormPrefill;
  onClose: () => void;
}> = ({ event, prefill, onClose }) => {
  const t = useTranslations('calendar.form');
  const tc = useTranslations('calendar');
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
    <Dialog
      isOpen
      onClose={onClose}
      overlayClassName="!z-[1003]"
      width={600}
      tall
      title={editing ? t('editTitle') : t('newTitle')}
      action={{
        label: save.isPending ? t('saving') : t('save'),
        onClick: () => void submit(),
        disabled: save.isPending || offline,
      }}
    >
      <div className="flex flex-col gap-3.5">
        {offline && <FieldHint>{tc('needsConnection')}</FieldHint>}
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
          <TextField
            label={t('name')}
            value={draft.name}
            onValue={(name) => set({ name })}
            error={shownError === 'name' && errorText.name}
            maxLength={100}
            placeholder={t('namePlaceholder')}
            autoFocus={!editing}
          />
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
          <Caption>{t('kind')}</Caption>
          <Segmented
            equal
            ariaLabel={t('kind')}
            value={draft.kind}
            options={[
              { value: 'real', label: t('real') },
              { value: 'fictional', label: t('fictional') },
            ]}
            onChange={(kind) => set({ kind: kind as CalendarEventKind })}
          />
          <div className="mt-1.5">
            <FieldHint>{t('kindHint')}</FieldHint>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-stretch gap-2">
            {draft.imageUrl ? (
              <div className="dp-field flex min-h-[52px] flex-1 items-center gap-3 rounded-xl px-3">
                <img
                  src={draft.imageUrl}
                  alt=""
                  className="size-7 rounded-md object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold text-white/75">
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
                  label={t('flag')}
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
          {shownError === 'flag' && (
            <div className="mt-1.5">
              <ErrorLine id="calendar-event-error">{errorText.flag}</ErrorLine>
            </div>
          )}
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
                label={t('country')}
                className="w-full"
                getImageClassName={(option) =>
                  option.isExisting ? 'w-7 h-7 !object-contain' : 'w-7 h-5'
                }
              />
              <div className="mt-1.5">
                <FieldHint>{t('countryHint')}</FieldHint>
              </div>
            </div>
          )}
        </div>

        <div>
          <div className="grid grid-cols-[1.4fr_1fr] gap-2">
            <TextField
              label={t('date')}
              type="date"
              value={draft.date}
              onValue={(date) => set({ date })}
              aria-invalid={
                shownError === 'date' || shownError === 'past' || undefined
              }
            />
            {!draft.noTime && (
              <TextField
                label={t('time')}
                type="time"
                value={draft.time}
                onValue={(time) => set({ time })}
                aria-invalid={shownError === 'time' || undefined}
              />
            )}
          </div>
          <Checkbox
            id="calendar-event-noTime"
            checked={draft.noTime}
            onChange={(e) =>
              set({
                noTime: e.target.checked,
                hasEnd: e.target.checked ? false : draft.hasEnd,
              })
            }
            label={t('noTime')}
          />
          {(shownError === 'date' ||
            shownError === 'time' ||
            shownError === 'past') && (
            <div className="mt-1.5">
              <ErrorLine id="calendar-event-error">
                {errorText[shownError]}
              </ErrorLine>
            </div>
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
            label={t('timeZone')}
            withIndicator={false}
            className="w-full"
          />
          <div className="mt-1.5">
            <FieldHint>
              {ownTime
                ? t('timeZoneHint', { time: ownTime })
                : t('timeZoneHintSame')}
            </FieldHint>
          </div>
        </div>

        {!draft.noTime && (
          <div>
            <Checkbox
              id="calendar-event-hasEnd"
              checked={draft.hasEnd}
              onChange={(e) =>
                set({
                  hasEnd: e.target.checked,
                  endDate:
                    e.target.checked && !draft.endDate
                      ? draft.date
                      : draft.endDate,
                })
              }
              label={t('hasEnd')}
            />
            {draft.hasEnd ? (
              <div className="mt-2 grid grid-cols-[1.4fr_1fr] gap-2">
                <TextField
                  label={t('endDate')}
                  type="date"
                  value={draft.endDate}
                  onValue={(endDate) => set({ endDate })}
                  aria-invalid={shownError === 'end' || undefined}
                />
                <TextField
                  label={t('endTime')}
                  type="time"
                  value={draft.endTime}
                  onValue={(endTime) => set({ endTime })}
                  aria-invalid={shownError === 'end' || undefined}
                />
              </div>
            ) : (
              <div className="-mt-1">
                <FieldHint>{t('endHint')}</FieldHint>
              </div>
            )}
            {shownError === 'end' && (
              <div className="mt-1.5">
                <ErrorLine id="calendar-event-error">{errorText.end}</ErrorLine>
              </div>
            )}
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
                label={t('lineup')}
                withIndicator={false}
                className="w-full"
              />
              <div className="mt-1.5">
                <FieldHint>{t('lineupHint')}</FieldHint>
              </div>
            </>
          )}
        </div>

        <div>
          <Caption>{t('visibility')}</Caption>
          <Segmented
            equal
            ariaLabel={t('visibility')}
            value={draft.isPublic ? 'public' : 'private'}
            options={[
              { value: 'public', label: t('public') },
              { value: 'private', label: t('private') },
            ]}
            onChange={(v) => set({ isPublic: v === 'public' })}
          />
          <div className="mt-1.5">
            <FieldHint>
              {draft.isPublic ? t('publicHint') : t('privateHint')}
            </FieldHint>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

/** What the next control is about, where it has no name inside. */
const Caption: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="mb-2 text-[13px] font-bold text-white/75">{children}</p>
);

export default EventFormModal;
