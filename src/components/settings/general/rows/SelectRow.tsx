import { useTranslations } from 'next-intl';
import React from 'react';

import { SelectItem } from '../model/types';

import { InlineTip } from './InlineTip';

import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { Settings, useGeneralStore } from '@/state/generalStore';

interface SelectRowProps {
  item: SelectItem;
}

export const SelectRow: React.FC<SelectRowProps> = ({ item }) => {
  const t = useTranslations();
  const value = useGeneralStore((s) => s.settings[item.settingKey]) as string;
  const setSettings = useGeneralStore((s) => s.setSettings);
  const label = item.labelKey ? t(item.labelKey) : undefined;

  return (
    <div className="px-3 py-2">
      {label && item.tipKey && (
        // With a tip the label is drawn here, like a segmented row's.
        <div className="mb-1 flex items-center gap-[7px] text-sm font-medium text-white/70">
          {label}
          <InlineTip tipKey={item.tipKey} />
        </div>
      )}
      <CustomSelect
        id={item.id}
        options={item
          .options()
          .map((option) =>
            'labelKey' in option
              ? { value: option.value, label: t(option.labelKey) }
              : option,
          )}
        value={value}
        onChange={(next) =>
          setSettings({ [item.settingKey]: next } as Partial<Settings>)
        }
        label={item.tipKey ? undefined : label}
        ariaLabel={label}
        className="w-full"
        withIndicator={false}
      />
    </div>
  );
};
