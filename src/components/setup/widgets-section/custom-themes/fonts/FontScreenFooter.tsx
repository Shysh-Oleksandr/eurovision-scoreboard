import { useTranslations } from 'next-intl';
import React from 'react';

import type { FontScreens } from './useFontScreens';

import Button from '@/components/common/Button';

/**
 * The window's footer while Edit font or Upload font is open: a font is
 * saved as it's changed, so the window's own Save would say the wrong thing.
 */
const FontScreenFooter: React.FC<{ screens: FontScreens }> = ({
  screens: { screen, back },
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const tc = useTranslations('common');
  const isEdit = screen.name === 'edit';

  return (
    <div className="dp-frame-foot flex items-center gap-3 px-3.5 pb-[calc(10px+var(--modal-safe-bottom,0px))] pt-[10px] 2cols:px-5">
      {isEdit && (
        <p className="min-w-0 flex-1 text-[13px] font-medium leading-[1.4] text-white/75">
          {t('savedAsYouGo')}
        </p>
      )}
      <Button
        variant="surface"
        size="lg"
        className={isEdit ? 'flex-none px-5' : 'ml-auto px-5'}
        onClick={back}
      >
        {isEdit ? tc('done') : tc('cancel')}
      </Button>
    </div>
  );
};

export default FontScreenFooter;
