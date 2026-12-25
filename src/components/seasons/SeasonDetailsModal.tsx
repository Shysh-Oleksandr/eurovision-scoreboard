'use client';

import { Globe, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useRef, useState } from 'react';

import SeasonDialog from './SeasonDialog';
import { useSeasonUiStore } from './seasonUiStore';

import { UploadIcon } from '@/assets/icons/UploadIcon';
import Button from '@/components/common/Button';
import { toastWithAction } from '@/components/common/ToastBody';
import {
  Field,
  FieldError,
  INPUT_CLASS,
} from '@/components/setup/widgets-section/contests/dialogFields';
import { parseContestYear } from '@/components/setup/widgets-section/contests/saveContest';
import { Segmented } from '@/components/simulation/columnLayout/controls';
import { buildShareUrl } from '@/helpers/shareUrl';
import { toast } from '@/helpers/toast';
import {
  saveSeasonRecord,
  setSeasonVisibility,
  updateSeasonDetails,
} from '@/seasons/seasonActions';
import { seasonApi } from '@/seasons/seasonApi';
import { useSeasonStore } from '@/seasons/seasonStore';
import { isLocalId } from '@/seasons/types';
import { useIsOffline } from '@/state/connectivityStore';
import { useAuthStore } from '@/state/useAuthStore';

/**
 * Edit details for the season (header ⋯, spec §2 "Details"): its own name,
 * year, logo and description, filled from the main contest once (the main
 * contest keeps its own logo), and Private / Public for the season and all
 * its contests (spec §12; it needs the account).
 */
const SeasonDetailsModal: React.FC = () => {
  const t = useTranslations('seasons.details');
  const tc = useTranslations('common');
  const tw = useTranslations('widgets');
  const tCard = useTranslations('seasons.card');
  const tSave = useTranslations('widgets.contests.saveDialog');
  const isOpen = useSeasonUiStore((state) => state.details);
  const season = useSeasonStore((state) => state.season);
  const user = useAuthStore((state) => state.user);
  const offline = useIsOffline();
  const ids = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [year, setYear] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (!isOpen || !season) return;
    setName(season.name);
    setYear(String(season.year));
    setDescription(season.description ?? '');
    setIsPublic(!!season.isPublic);
    // Filled when it opens, not on every season change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!season) return null;

  const close = () => useSeasonUiStore.setState({ details: false });
  const parsedYear = parseContestYear(year);
  const detailsChanged =
    name.trim() !== season.name ||
    parsedYear !== season.year ||
    description.trim() !== (season.description ?? '');
  const visibilityChanged = isPublic !== !!season.isPublic;
  const canSave =
    !!name.trim() && !!parsedYear && (detailsChanged || visibilityChanged);
  const canUseLogo = !!user && !isLocalId(season._id) && !offline;
  const yearInvalid = (year.length === 4 && !parsedYear) || year === '';
  const stopDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const save = async () => {
    if (!canSave || !parsedYear) return;
    setSaving(true);
    try {
      if (detailsChanged) {
        await updateSeasonDetails({
          name: name.trim(),
          year: parsedYear,
          description: description.trim() || undefined,
        });
      }
      if (visibilityChanged) await setSeasonVisibility(isPublic);
      close();
      if (visibilityChanged && isPublic) {
        toastWithAction({
          message: t('madePublic'),
          action: tCard('copyLink'),
          doneLabel: tCard('copied'),
          onAction: () =>
            navigator.clipboard.writeText(
              buildShareUrl({ season: season._id }),
            ),
        });
      }
    } catch {
      toast.error(t('failed'));
    } finally {
      setSaving(false);
    }
  };

  const setLogo = async (file: File | null) => {
    setLogoBusy(true);
    try {
      const updated = file
        ? await seasonApi.uploadLogo(season._id, file)
        : await seasonApi.clearLogo(season._id);
      const current = useSeasonStore.getState().season ?? season;

      await saveSeasonRecord({
        ...current,
        logoUrl: updated.logoUrl,
        updatedAt: updated.updatedAt,
      });
    } catch {
      toast.error(t('failed'));
    } finally {
      setLogoBusy(false);
    }
  };

  // Enter in a one-line field saves, as in the contest dialogs.
  const submitOnEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    void save();
  };

  return (
    <SeasonDialog
      isOpen={isOpen}
      onClose={close}
      title={t('title')}
      subtitle={t('subtitle')}
      quiet={{ label: tc('cancel'), onClick: close }}
      cta={{
        label: t('save'),
        onClick: () => void save(),
        disabled: !canSave,
        isLoading: saving,
      }}
    >
      <form
        className="flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="flex gap-2.5">
          <Field
            label={t('name')}
            htmlFor={`${ids}-name`}
            invalid={!name.trim()}
            className="flex-1 min-w-0"
          >
            <input
              id={`${ids}-name`}
              value={name}
              maxLength={120}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={submitOnEnter}
              aria-invalid={!name.trim() || undefined}
              className={INPUT_CLASS}
            />
          </Field>
          <Field
            label={t('year')}
            htmlFor={`${ids}-year`}
            invalid={yearInvalid}
            className="w-[92px] flex-none"
          >
            <input
              id={`${ids}-year`}
              value={year}
              inputMode="numeric"
              autoComplete="off"
              onChange={(e) =>
                setYear(e.target.value.replace(/\D/g, '').slice(0, 4))
              }
              onKeyDown={submitOnEnter}
              aria-invalid={yearInvalid || undefined}
              aria-describedby={yearInvalid ? `${ids}-year-error` : undefined}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </Field>
        </div>
        {yearInvalid && (
          <FieldError id={`${ids}-year-error`}>
            {tSave('yearInvalid')}
          </FieldError>
        )}
        <Field label={t('description')} htmlFor={`${ids}-description`}>
          <textarea
            id={`${ids}-description`}
            value={description}
            maxLength={800}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
            className={`${INPUT_CLASS} resize-none !leading-5 py-0.5`}
          />
        </Field>

        <div className="mt-1">
          <Segmented
            ariaLabel={t('visibility')}
            value={isPublic ? 'public' : 'private'}
            onChange={(value) => setIsPublic(value === 'public')}
            disabled={!canUseLogo}
            options={[
              {
                value: 'private',
                label: tw('private'),
                icon: <Lock className="size-[15px]" />,
              },
              {
                value: 'public',
                label: tw('public'),
                icon: <Globe className="size-[15px]" />,
              },
            ]}
          />
          <p className="mt-1.5 px-1 text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty">
            {!canUseLogo
              ? t('visibilitySignIn')
              : isPublic
              ? t('publicHint')
              : t('privateHint')}
          </p>
        </div>

        <div className="pt-1">
          <p className="px-1 text-[13px] font-extrabold">{t('logo')}</p>
          <p className="px-1 mt-0.5 text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty">
            {canUseLogo ? t('logoHint') : t('logoSignIn')}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const file = e.target.files?.[0];

              e.target.value = '';
              if (file) void setLogo(file);
            }}
          />
          {season.logoUrl ? (
            <div className="mt-2 flex items-center gap-3">
              <img
                src={season.logoUrl}
                alt={t('logo')}
                className="h-16 w-auto max-w-[160px] rounded-[10px] object-contain"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="surface"
                  label={tSave('logoReplace')}
                  disabled={!canUseLogo}
                  isLoading={logoBusy}
                  onClick={() => fileRef.current?.click()}
                />
                <Button
                  size="sm"
                  variant="surface"
                  label={tSave('logoRemove')}
                  disabled={!canUseLogo || logoBusy}
                  onClick={() => void setLogo(null)}
                />
              </div>
            </div>
          ) : canUseLogo ? (
            <button
              type="button"
              disabled={logoBusy}
              aria-busy={logoBusy || undefined}
              onClick={() => fileRef.current?.click()}
              onDragEnter={(e) => {
                stopDrag(e);
                if (e.dataTransfer.items?.length) setDragOver(true);
              }}
              onDragLeave={(e) => {
                stopDrag(e);
                setDragOver(false);
              }}
              onDragOver={stopDrag}
              onDrop={(e) => {
                stopDrag(e);
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];

                if (file) void setLogo(file);
              }}
              className={`mt-2 w-full flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-[13px] font-semibold text-white/85 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-50 ${
                dragOver
                  ? 'border-accent bg-white/[0.06]'
                  : 'border-[var(--hair-2)] enabled:hover:border-white/30 enabled:hover:bg-white/[0.04]'
              }`}
            >
              <UploadIcon
                className="size-6 text-white/85 pointer-events-none"
                aria-hidden="true"
              />
              <span className="pointer-events-none text-center">
                {tc('dragAndDropOrClickToUpload')}
              </span>
            </button>
          ) : null}
        </div>
      </form>
    </SeasonDialog>
  );
};

export default SeasonDetailsModal;
