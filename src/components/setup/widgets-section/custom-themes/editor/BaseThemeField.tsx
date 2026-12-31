import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { changeBase } from '../draft/model';
import { useThemeDraft } from '../draft/ThemeDraftProvider';

import SectionGroup from './SectionGroup';
import { useDraftEdits } from './useDraftEdits';

import EditionPicker from '@/components/setup/hub/picker/EditionPicker';
import type { PickerItem } from '@/components/setup/hub/picker/pickerItems';
import { THEME_EDITIONS } from '@/components/setup/hub/picker/themeEditions';
import { getThemeBackground } from '@/theme/themes';

const NO_PINNED: PickerItem[] = [];

/** The built-in theme everything unchanged comes from. */
const BaseThemeField: React.FC = () => {
  const t = useTranslations('widgets.themes.editor.look');
  const tPicker = useTranslations('setup.eventSetupModal.picker');
  const { edit } = useDraftEdits();
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const current = THEME_EDITIONS.find((item) => item.value === baseThemeYear);

  return (
    <SectionGroup title={t('baseTheme')}>
      <div className="dp-te-base">
        <EditionPicker
          id="theme-base-select"
          title={t('baseTheme')}
          caption={null}
          current={current}
          value={baseThemeYear}
          editions={THEME_EDITIONS}
          pinned={NO_PINNED}
          onChange={(year) => edit((draft) => changeBase(draft, year))}
          fallbackSeries={current?.series}
          searchPlaceholder={tPicker('searchThemes')}
          triggerClassName="dp-te-base-field"
          triggerContent={
            <>
              <span
                aria-hidden
                className="dp-te-base-pic"
                style={{
                  backgroundImage: `url("${
                    current?.thumbnailUrl ?? getThemeBackground(baseThemeYear)
                  }")`,
                }}
              />
              <b>{current?.name ?? baseThemeYear}</b>
              <ChevronDown className="size-[18px] flex-none" aria-hidden />
            </>
          }
        />
      </div>
      <p className="dp-te-hint mt-[9px]">{t('baseThemeHint')}</p>
    </SectionGroup>
  );
};

export default BaseThemeField;
