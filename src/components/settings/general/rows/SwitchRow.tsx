import { useTranslations } from 'next-intl';
import React from 'react';

import { SwitchItem } from '../model/types';

import { RowText } from './SettingsRow';

import { playHaptic } from '@/native/haptics';
import { Settings, useGeneralStore } from '@/state/generalStore';

interface SwitchRowProps {
  item: SwitchItem;
  hint?: string;
  query?: string;
}

/** On or off: the whole row takes the press. */
export const SwitchRow: React.FC<SwitchRowProps> = ({ item, hint, query }) => {
  const t = useTranslations();
  const { on, off } = item.values ?? { on: true, off: false };
  const isOn = useGeneralStore((s) => s.settings[item.settingKey] === on);
  const setSettings = useGeneralStore((s) => s.setSettings);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={() => {
        playHaptic({ id: 'toggle', on: !isOn });
        setSettings({
          [item.settingKey]: isOn ? off : on,
        } as Partial<Settings>);
        item.onChange?.(!isOn);
      }}
      className="dp-set-line"
      data-beside=""
    >
      <RowText label={t(item.labelKey)} hint={hint} query={query} />
      <span aria-hidden="true" className="dp-switch" />
    </button>
  );
};
