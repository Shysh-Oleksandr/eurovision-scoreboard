'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useRef, useState } from 'react';

import SeasonDialog from './SeasonDialog';
import { useSeasonUiStore } from './seasonUiStore';

import Button from '@/components/common/Button';
import { InputField } from '@/components/common/InputField';
import { TextareaField } from '@/components/common/TextareaField';
import { parseContestYear } from '@/components/setup/widgets-section/contests/saveContest';
import { toast } from '@/helpers/toast';
import { saveSeasonRecord, updateSeasonDetails } from '@/seasons/seasonActions';
import { seasonApi } from '@/seasons/seasonApi';
import { useSeasonStore } from '@/seasons/seasonStore';
import { isLocalId } from '@/seasons/types';
import { useIsOffline } from '@/state/connectivityStore';
import { useAuthStore } from '@/state/useAuthStore';

/**
 * Edit details for the season (header ⋯, spec §2 "Details"): its own name,
 * year, logo and description, filled from the main contest once. The main
 * contest keeps its own logo.
 */
const SeasonDetailsModal: React.FC = () => {
  const t = useTranslations('seasons.details');
  const tc = useTranslations('common');
  const isOpen = useSeasonUiStore((state) => state.details);
  const season = useSeasonStore((state) => state.season);
  const user = useAuthStore((state) => state.user);
  const offline = useIsOffline();
  const ids = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [year, setYear] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);

  useEffect(() => {
    if (!isOpen || !season) return;
    setName(season.name);
    setYear(String(season.year));
    setDescription(season.description ?? '');
    // Filled when it opens, not on every season change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!season) return null;

  const close = () => useSeasonUiStore.setState({ details: false });
  const parsedYear = parseContestYear(year);
  const changed =
    name.trim() !== season.name ||
    parsedYear !== season.year ||
    description.trim() !== (season.description ?? '');
  const canSave = !!name.trim() && !!parsedYear && changed;
  const canUseLogo = !!user && !isLocalId(season._id) && !offline;

  const save = async () => {
    if (!canSave || !parsedYear) return;
    setSaving(true);
    try {
      await updateSeasonDetails({
        name: name.trim(),
        year: parsedYear,
        description: description.trim() || undefined,
      });
      close();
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

  return (
    <SeasonDialog
      isOpen={isOpen}
      onClose={close}
      title={t('title')}
      quiet={{ label: tc('cancel'), onClick: close }}
      cta={{
        label: t('save'),
        onClick: () => void save(),
        disabled: !canSave,
        isLoading: saving,
      }}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <InputField
          id={`${ids}-name`}
          label={t('name')}
          hint={t('nameHint')}
          inputProps={{
            value: name,
            maxLength: 120,
            onChange: (e) => setName(e.target.value),
          }}
        />
        <InputField
          id={`${ids}-year`}
          label={t('year')}
          inputProps={{
            value: year,
            inputMode: 'numeric',
            maxLength: 4,
            onChange: (e) => setYear(e.target.value),
          }}
        />
        <TextareaField
          id={`${ids}-description`}
          label={t('description')}
          rows={3}
          textareaProps={{
            value: description,
            maxLength: 800,
            onChange: (e) => setDescription(e.target.value),
          }}
        />
        <div className="flex flex-col gap-2">
          <span className="text-white font-medium">{t('logo')}</span>
          <div className="flex items-center gap-2.5">
            {season.logoUrl && (
              <img
                src={season.logoUrl}
                alt=""
                className="size-10 rounded-md object-contain bg-black/20"
              />
            )}
            <Button
              variant="surface"
              size="md"
              disabled={!canUseLogo}
              isLoading={logoBusy}
              onClick={() => fileRef.current?.click()}
            >
              {t('upload')}
            </Button>
            {season.logoUrl && (
              <Button
                variant="surface"
                size="md"
                className="dp-act--quiet"
                disabled={!canUseLogo || logoBusy}
                onClick={() => void setLogo(null)}
              >
                {t('remove')}
              </Button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];

                e.target.value = '';
                if (file) void setLogo(file);
              }}
            />
          </div>
          <span className="text-white/60 text-sm leading-snug">
            {canUseLogo ? t('logoHint') : t('logoSignIn')}
          </span>
        </div>
      </form>
    </SeasonDialog>
  );
};

export default SeasonDetailsModal;
