import { useLocale, useTranslations } from 'next-intl';
import React from 'react';
import { useStore } from 'zustand';

import { type DeviceDraft } from '../draft/deviceDraft';
import { isDirty } from '../draft/model';
import {
  useThemeDraftActions,
  useThemeDraftStore,
} from '../draft/ThemeDraftProvider';

import EditorNotice from './EditorNotice';

import { languageTag } from '@/i18n/catalog';

/** "today", "yesterday", "3 days ago", by the calendar. */
const dayName = (at: number, locale: string) => {
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(at) - midnight(Date.now())) / 86_400_000);

  return new Intl.RelativeTimeFormat(languageTag(locale), {
    numeric: 'auto',
  }).format(Math.min(0, days), 'day');
};

export interface RestoredDraft
  extends Pick<DeviceDraft, 'writtenAt' | 'hasLostVideo'> {
  isThemeChanged: boolean;
}

/** The editor opened with a draft: since when, and the way out of it. */
const DraftNotice: React.FC<{ restored: RestoredDraft; disabled: boolean }> = ({
  restored: { writtenAt, hasLostVideo, isThemeChanged },
  disabled,
}) => {
  const t = useTranslations('widgets.themes.editor.draft');
  const locale = useLocale();
  const store = useThemeDraftStore();
  const { edit } = useThemeDraftActions();
  // Gone after Start over; Undo brings the draft back, and this with it.
  const isDraft = useStore(store, ({ draft, start }) => isDirty(draft, start));

  if (!isDraft) return null;

  return (
    <EditorNotice
      text={[
        t('from', { when: dayName(writtenAt, locale) }),
        isThemeChanged && t('themeChanged'),
        hasLostVideo && t('noVideo'),
      ]
        .filter(Boolean)
        .join(' ')}
      action={t('startOver')}
      onAction={() => edit(() => store.getState().start)}
      disabled={disabled}
    />
  );
};

export default DraftNotice;
