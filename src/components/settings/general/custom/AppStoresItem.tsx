'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { SettingsRow } from '../rows/SettingsRow';

import { StoreLinkButton } from '@/components/appPromo/StoreLinks';
import { useDevicePlatform } from '@/components/appPromo/useAppPromo';

/**
 * The store links, for good: where to find the apps after the
 * setup hub's announcement is gone. Website only (`APP_STORES_LIVE`).
 */
export const AppStoresItem: React.FC<{ query?: string }> = ({ query }) => {
  const t = useTranslations('appPromo');
  const newTab = useDevicePlatform() === 'desktop';

  return (
    <SettingsRow
      label={t('settingsLabel')}
      hint={t('settingsDesc')}
      query={query}
    >
      <span className="dp-set-control">
        <StoreLinkButton store="app-store" newTab={newTab} />
        <StoreLinkButton store="google-play" newTab={newTab} />
      </span>
    </SettingsRow>
  );
};
