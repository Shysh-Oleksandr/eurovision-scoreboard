import { useTranslations } from 'next-intl';
import React from 'react';

import { ChoiceItem } from '../model/types';

import { RowText, SettingsRow } from './SettingsRow';

import CustomSelect from '@/components/common/customSelect/CustomSelect';
import Segmented from '@/components/common/Segmented';
import ChoiceTiles from '@/components/setup/widgets-section/custom-themes/editor/ChoiceTiles';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useGeneralStore } from '@/state/generalStore';

interface ChoiceRowProps {
  item: ChoiceItem;
  hint?: string;
  query?: string;
}

/** One of a few, as a list, side by side, or as pictures. */
export const ChoiceRow: React.FC<ChoiceRowProps> = ({ item, hint, query }) => {
  const t = useTranslations();
  const isPhone = useMediaQuery('(max-width: 575px)');
  const value = useGeneralStore((s) => item.choice.get(s.settings));
  const setSettings = useGeneralStore((s) => s.setSettings);
  const label = t(item.labelKey);
  const options = item.options();
  const named = options.map((option) => ({
    value: option.value,
    label: option.labelKey ? t(option.labelKey) : option.label ?? '',
  }));
  const pick = (next: string) => setSettings(item.choice.set(next));
  const preview = item.preview?.(value);

  if (item.kind === 'tiles') {
    return (
      <>
        <div className="dp-set-line" data-beside="">
          <RowText label={label} hint={hint} query={query} />
          {preview}
        </div>
        <div className="dp-set-tiles">
          <ChoiceTiles
            ariaLabel={label}
            value={value}
            columns={[options.length > 3 ? 2 : 3, options.length]}
            choices={options.map((option, i) => ({
              ...named[i],
              caption:
                // Three in a row on a phone: no room for a line each.
                option.captionKey && !(isPhone && options.length === 3)
                  ? t(option.captionKey)
                  : undefined,
              picture: option.picture?.(),
            }))}
            onChange={pick}
          />
        </div>
      </>
    );
  }

  return (
    <SettingsRow label={label} hint={hint} query={query}>
      {item.kind === 'select' ? (
        <CustomSelect
          options={named}
          value={value}
          onChange={pick}
          ariaLabel={label}
          withIndicator={false}
          className="dp-set-control"
        />
      ) : (
        <span className="dp-set-control">
          {preview}
          <Segmented
            size="md"
            wrap={isPhone}
            equal={isPhone}
            ariaLabel={label}
            value={value}
            options={named}
            onChange={pick}
            className="flex-auto"
          />
        </span>
      )}
    </SettingsRow>
  );
};
