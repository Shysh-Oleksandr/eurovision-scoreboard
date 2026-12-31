'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import { RestartIcon } from '@/assets/icons/RestartIcon';
import { TriangleAlertIcon } from '@/assets/icons/TriangleAlertIcon';
import Button from '@/components/common/Button';
import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useGeneralStore } from '@/state/generalStore';

/** "Reset all settings", with the app's confirmation before it. */
export const DangerResetItem: React.FC = () => {
  const t = useTranslations('settings');
  const resetAllSettings = useGeneralStore((s) => s.resetAllSettings);
  const { confirm } = useConfirmation();

  const doReset = () => {
    confirm({
      key: 'reset-all-settings',
      alwaysAsk: true,
      title: t('confirmations.resetAllSettings'),
      description: t('confirmations.resetAllSettingsDescription'),
      confirmText: t('general.resetAllSettings'),
      onConfirm: () => {
        resetAllSettings();
        toast.success(t('confirmations.resetAllSettingsSuccess'));
      },
    });
  };

  return (
    <div className="mx-3 my-2 rounded-[12px] border border-[var(--badge-red-bd)] bg-[var(--badge-red-bg)] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-[14.5px] font-bold text-[var(--badge-red-ink)]">
            <TriangleAlertIcon className="size-5 shrink-0" />
            {t('general.resetAllSettings')}
          </div>
          <p className="mt-1 text-[12.5px] text-white/50">
            {t('confirmations.resetAllSettingsDescription')}
          </p>
        </div>
        <Button
          variant="quiet"
          className="dp-act--danger justify-center max-sm:w-full"
          onClick={doReset}
          Icon={<RestartIcon className="size-4" />}
        >
          {t('general.resetAllSettings')}
        </Button>
      </div>
    </div>
  );
};
