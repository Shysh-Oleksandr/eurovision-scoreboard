'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { SettingsRow } from '../rows/SettingsRow';

import Button from '@/components/common/Button';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { resetSettings } from '@/state/resetSettings';

/** Every setting as it was at first; asks before it does. */
export const ResetItem: React.FC<{ query?: string }> = ({ query }) => {
  const t = useTranslations('settings.list');
  const { confirm } = useConfirmation();

  return (
    <SettingsRow
      label={t('reset')}
      hint={t('resetHint')}
      query={query}
      keepBeside
    >
      <Button
        variant="quiet"
        className="dp-act--danger"
        onClick={() =>
          confirm({
            key: 'reset-all-settings',
            alwaysAsk: true,
            title: t('resetTitle'),
            description: t('resetHint'),
            confirmText: t('reset'),
            onConfirm: () => {
              resetSettings();
              toast.success(t('resetDone'));
            },
          })
        }
      >
        {t('resetButton')}
      </Button>
    </SettingsRow>
  );
};
