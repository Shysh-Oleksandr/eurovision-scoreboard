import { useTranslations } from 'next-intl';
import React from 'react';

import { SliderItem } from '../model/types';

import { RangeSlider } from '@/components/common/RangeSlider';
import { Settings, useGeneralStore } from '@/state/generalStore';

interface SliderRowProps {
  item: SliderItem;
}

export const SliderRow: React.FC<SliderRowProps> = ({ item }) => {
  const t = useTranslations();
  const value = useGeneralStore((s) => s.settings[item.settingKey]) as number;
  const setSettings = useGeneralStore((s) => s.setSettings);
  const { valueKey, minLabelKey, maxLabelKey } = item;

  return (
    <div className="py-1.5">
      <RangeSlider
        id={`setting-${item.id}`}
        label={t(item.labelKey)}
        value={value}
        onChange={(next) =>
          setSettings({ [item.settingKey]: next } as Partial<Settings>)
        }
        min={item.min}
        max={item.max}
        step={item.step}
        displayValue={!!valueKey}
        formatValue={
          valueKey ? (next) => t(valueKey, { value: next }) : undefined
        }
        minLabel={minLabelKey && t(minLabelKey)}
        maxLabel={maxLabelKey && t(maxLabelKey)}
      />
    </div>
  );
};
