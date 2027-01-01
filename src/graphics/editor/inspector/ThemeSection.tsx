'use client';
import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { useThemeOptions } from '../../components/useThemeOptions';
import { designThemeLabel, sameDesignTheme } from '../../model/designTheme';
import { useEditorStore } from '../editorStore';
import { Field, Hint, SelectInput } from '../ui/controls';

import Button from '@/components/common/Button';

/**
 * "Theme" (canvas): the theme the design renders in — a built-in year or one
 * of the user's custom themes — saved with the document so it keeps this
 * look whatever theme the app switches to. The option list is built-in
 * years, the user's themes and, when needed, the theme the design already
 * carries (a remix of someone else's, or the active one while signed out).
 */
const ThemeSection: React.FC = () => {
  const t = useTranslations('graphics.inspector.theme');
  const theme = useEditorStore((s) => s.design.theme);
  const setTheme = useEditorStore((s) => s.setTheme);
  const { value, groups, pick, current, active } = useThemeOptions(
    theme,
    setTheme,
  );

  return (
    <>
      <Field label={t('theme')}>
        <SelectInput<string>
          value={value}
          groups={groups}
          onChange={pick}
          ariaLabel={t('theme')}
        />
      </Field>
      {!sameDesignTheme(current, active) && (
        <Button
          variant="surface"
          size="sm"
          className="w-full justify-center"
          Icon={<RotateCcw className="size-[14px]" />}
          onClick={() => setTheme(active)}
        >
          {t('useAppTheme', { name: designThemeLabel(active) })}
        </Button>
      )}
      <Hint icon>{t('savedWithDesign')}</Hint>
    </>
  );
};

export default ThemeSection;
