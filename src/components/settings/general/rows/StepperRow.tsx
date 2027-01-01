import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { StepperItem } from '../model/types';

import { SettingsRow } from './SettingsRow';

import { playHaptic } from '@/native/haptics';
import { Settings, useGeneralStore } from '@/state/generalStore';

interface StepperRowProps {
  item: StepperItem;
  hint?: string;
  query?: string;
}

/** A small number: one less, one more. */
export const StepperRow: React.FC<StepperRowProps> = ({
  item,
  hint,
  query,
}) => {
  const t = useTranslations();
  const value = useGeneralStore((s) => s.settings[item.settingKey]) as number;
  const setSettings = useGeneralStore((s) => s.setSettings);
  const label = t(item.labelKey);

  const step = (by: number) => {
    const next = Math.min(item.max, Math.max(item.min, value + by));

    if (next === value) return;
    playHaptic({ id: 'selection' });
    setSettings({ [item.settingKey]: next } as Partial<Settings>);
  };

  return (
    <SettingsRow label={label} hint={hint} query={query} keepBeside>
      <span role="group" aria-label={label} className="dp-set-stepper">
        <button
          type="button"
          aria-label={t('settings.list.less')}
          disabled={value <= item.min}
          onClick={() => step(-1)}
        >
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <span aria-live="polite">{value}</span>
        <button
          type="button"
          aria-label={t('settings.list.more')}
          disabled={value >= item.max}
          onClick={() => step(1)}
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </span>
    </SettingsRow>
  );
};
