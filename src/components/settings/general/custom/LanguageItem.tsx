import { useTranslations } from 'next-intl';
import React from 'react';

import { LanguageSelector } from '../../LanguageSelector';
import { SettingsRow } from '../rows/SettingsRow';

/** The app's language; it lives outside the settings. */
export const LanguageItem: React.FC<{ query?: string }> = ({ query }) => {
  const t = useTranslations('settings.ui');

  return (
    <SettingsRow label={t('language')} query={query}>
      <LanguageSelector />
    </SettingsRow>
  );
};
