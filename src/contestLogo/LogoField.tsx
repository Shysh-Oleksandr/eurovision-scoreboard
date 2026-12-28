'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import ContestLogo from './ContestLogo';
import {
  type DraftLogo,
  isWideLogo,
  LOGO_LIMITS,
  type LogoValue,
  showsContestName,
} from './model';
import { LOGO_MAX_MB, LOGO_TYPES, LogoError, prepareLogo } from './prepareLogo';
import { useLogoView } from './useContestLogo';

import { UploadIcon } from '@/assets/icons/UploadIcon';
import Button from '@/components/common/Button';
import {
  CheckRow,
  FieldError,
} from '@/components/setup/widgets-section/contests/dialogFields';
import { useShareBgImage } from '@/components/simulation/share/useShareBgImage';
import { getFlagPath } from '@/helpers/getFlagPath';
import { loadImageDataUrl } from '@/helpers/imageDataUrl';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';
import { getHostingCountryLogo } from '@/theme/hosting';

interface LogoFieldProps {
  value: LogoValue | null;
  onChange: (value: LogoValue | null) => void;
  /** The contest's name and year, as the header shows them. */
  contestLabel: string;
  /** The host picked in the dialog: its heart shows without a logo. */
  hostCode?: string;
  /** Offered while there's none: last year's (docs/contest-logo.md §5). */
  lastYear?: DraftLogo | null;
  /** Why it can't be changed now; the field only says so. */
  locked?: string | null;
  /** Someone else's logo can be replaced, not removed. */
  canRemove?: boolean;
  /** Opened from the contest card's logo: focus lands here. */
  autoFocus?: boolean;
  /** While an image is being prepared: saving waits. */
  onBusyChange?: (busy: boolean) => void;
}

const isBanner = (logo: LogoValue | null): boolean => !!logo && !logo.display;

/**
 * A contest's logo in its dialogs: upload, a preview of the scoreboard's
 * header, whether the contest's name shows beside it. Only changes
 * `value`; the dialog's own button saves.
 */
const LogoField: React.FC<LogoFieldProps> = ({
  value,
  onChange,
  contestLabel,
  hostCode,
  lastYear = null,
  locked = null,
  canRemove = true,
  autoFocus = false,
  onBusyChange,
}) => {
  const t = useTranslations('contestLogo');
  const tSave = useTranslations('widgets.contests.saveDialog');
  const tError = useTranslations('error.imageUpload');
  const fieldRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusyState] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const mounted = useRef(true);

  const setBusy = (next: boolean) => {
    setBusyState(next);
    onBusyChange?.(next);
  };

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  // After the dialog's own focus (60 ms).
  useEffect(() => {
    if (!autoFocus) return undefined;
    const timeout = window.setTimeout(() => {
      fieldRef.current?.scrollIntoView({ block: 'nearest' });
      fieldRef.current
        ?.querySelector<HTMLElement>('button')
        ?.focus({ preventScroll: true });
    }, 120);

    return () => window.clearTimeout(timeout);
  }, [autoFocus]);

  const problemText = (problem: LogoError['problem']) => {
    if (problem === 'type') return tError('errorUnsupportedImageType');
    if (problem === 'size')
      return tError('errorImageTooLarge', { maxSize: LOGO_MAX_MB });

    return t('unreadable');
  };

  const prepare = async (
    read: () => Promise<Blob>,
    failure: (error: unknown) => string,
    banner?: LogoValue,
  ) => {
    setError(null);
    setBusy(true);
    try {
      const { dataUrl, display } = await prepareLogo(await read());

      if (mounted.current)
        onChange({
          kind: 'picked',
          dataUrl,
          display,
          ...(banner ? { banner } : {}),
        });
    } catch (e) {
      if (mounted.current) setError(failure(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const pick = (file: File | null | undefined) => {
    if (!file || busy || locked) return;
    void prepare(
      async () => file,
      (e) => problemText(e instanceof LogoError ? e.problem : 'unreadable'),
    );
  };

  const banner =
    value?.kind === 'picked' && value.banner
      ? value.banner
      : isBanner(value)
      ? value
      : null;

  const showBanner = (on: boolean) => {
    if (!banner || busy) return;
    if (!on) {
      setError(null);
      onChange(banner);

      return;
    }
    const url = 'url' in banner ? banner.url : '';

    // Prepared as if it had just been picked: margins, size, backing.
    void prepare(
      async () => (await fetch(await loadImageDataUrl(url))).blob(),
      () => t('bannerFailed'),
      banner,
    );
  };

  const stopDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const { display } = value ?? {};

  return (
    <div
      ref={fieldRef}
      role="group"
      aria-label={t('title')}
      aria-busy={busy || undefined}
      className={`dp-logo-field flex flex-col gap-2.5 rounded-xl px-3 pb-3 pt-2.5 ${
        dragOver ? '!border-accent' : ''
      }`}
      onDragEnter={(e) => {
        stopDrag(e);
        if (!locked && e.dataTransfer.items?.length) setDragOver(true);
      }}
      onDragOver={stopDrag}
      onDragLeave={(e) => {
        stopDrag(e);
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setDragOver(false);
      }}
      onDrop={(e) => {
        stopDrag(e);
        setDragOver(false);
        pick(e.dataTransfer.files?.[0]);
      }}
    >
      <span className="text-[12px] font-semibold leading-none text-white/75">
        {t('title')}
      </span>
      <input
        ref={fileRef}
        type="file"
        accept={LOGO_TYPES.join(', ')}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          // The same file can be picked again.
          e.target.value = '';
        }}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />
      {value && (
        <HeaderPreview
          logo={value}
          contestLabel={contestLabel}
          hostCode={hostCode}
        />
      )}
      {locked ? (
        <p className="text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty">
          {locked}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="surface"
              size="sm"
              className="!h-10"
              label={value ? tSave('logoReplace') : t('upload')}
              Icon={
                value ? undefined : (
                  <UploadIcon className="size-[18px]" aria-hidden="true" />
                )
              }
              isLoading={busy}
              disabled={busy}
              onClick={() => fileRef.current?.click()}
            />
            {value && canRemove && (
              <Button
                variant="surface"
                size="sm"
                className="!h-10"
                label={tSave('logoRemove')}
                disabled={busy}
                onClick={() => {
                  setError(null);
                  onChange(null);
                }}
              />
            )}
            {!value && lastYear?.display && (
              <Button
                variant="surface"
                size="sm"
                className="!h-10"
                label={t('lastYear')}
                Icon={<LogoThumb logo={lastYear} />}
                disabled={busy}
                onClick={() => {
                  setError(null);
                  onChange(lastYear);
                }}
              />
            )}
          </div>
          {error && <FieldError id="contest-logo-error">{error}</FieldError>}
          {!value && !error && (
            <p className="text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty">
              {t('hint')}
            </p>
          )}
          {(banner || display) && (
            <div className="-mx-2.5 -mb-1.5 flex flex-col">
              {banner && (
                <CheckRow
                  pressed={!!display}
                  onChange={showBanner}
                  label={t('banner')}
                  hint={display ? t('bannerOn') : t('bannerOff')}
                />
              )}
              {value && display && (
                <CheckRow
                  pressed={showsContestName(display)}
                  onChange={(on) =>
                    onChange({
                      ...value,
                      display: {
                        aspect: display.aspect,
                        backing: display.backing,
                        // What it would be anyway stays automatic.
                        ...(on === !isWideLogo(display)
                          ? {}
                          : { showName: on }),
                      },
                    } as LogoValue)
                  }
                  label={t('showName')}
                  hint={
                    showsContestName(display)
                      ? isWideLogo(display)
                        ? t('showNameOnWide')
                        : t('showNameOn')
                      : isWideLogo(display)
                      ? t('showNameWide')
                      : t('showNameOff')
                  }
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};

/** A small logo on a button or in a row. */
export const LogoThumb = ({ logo }: { logo: LogoValue }) => {
  const view = useLogoView(logo);

  return view ? <ContestLogo logo={view} limits={LOGO_LIMITS.thumb} /> : null;
};

/** The scoreboard's header with this logo, over the current theme. */
const HeaderPreview = ({
  logo,
  contestLabel,
  hostCode,
}: {
  logo: LogoValue;
  contestLabel: string;
  hostCode?: string;
}) => {
  const t = useTranslations('contestLogo');
  const background = useShareBgImage();
  const isWide = useMediaQuery('(min-width: 576px)');
  const view = useLogoView(logo);
  const whiteHearts = useGeneralStore(
    (state) => state.settings.shouldUse2026WhiteHeartFlags,
  );
  const getHostingCountry = useGeneralStore((state) => state.getHostingCountry);
  const host = useCountriesStore((state) =>
    hostCode
      ? state.getAllCountries().find((country) => country.code === hostCode)
      : undefined,
  );
  // The preview's stage is the show's last one, the final.
  const stage = useCountriesStore(
    ({ configuredEventStages }) =>
      [...configuredEventStages].sort((x, y) => y.order - x.order)[0]?.name,
  );
  const heart = getHostingCountryLogo(
    host ?? getHostingCountry(),
    true,
    whiteHearts,
  );
  const showsName = !view || showsContestName(view.display, { phone: !isWide });

  return (
    <div
      role="img"
      aria-label={t('preview')}
      className="flex min-h-[74px] items-center gap-2.5 overflow-hidden rounded-[9px] bg-cover bg-top px-3.5 py-3 ring-1 ring-inset ring-white/10"
      style={{ backgroundImage: `url("${background}")` }}
    >
      {view ? (
        <ContestLogo
          logo={view}
          limits={isWide ? LOGO_LIMITS.header : LOGO_LIMITS.headerPhone}
        />
      ) : (
        <img
          src={heart.logo}
          alt=""
          className={`flex-none ${
            heart.isExisting
              ? 'size-10 object-contain'
              : 'h-[30px] w-10 rounded-sm object-cover'
          }`}
          onError={(e) => {
            e.currentTarget.src = getFlagPath('ww');
          }}
        />
      )}
      <span className="min-w-0 text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.35),0_0_12px_rgb(0_0_0/0.2)] [text-wrap:balance]">
        <span className="text-[19px] font-extrabold leading-tight tracking-[-0.022em]">
          {stage}
        </span>
        {showsName && (
          <>
            {' '}
            <span className="ml-0.5 text-[13px] font-semibold text-white/70">
              {contestLabel}
            </span>
          </>
        )}
      </span>
    </div>
  );
};

export default LogoField;
