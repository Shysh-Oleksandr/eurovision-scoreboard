import { useTranslations } from 'next-intl';
import React from 'react';

import EditorDialog from './EditorDialog';

import Button from '@/components/common/Button';

interface CloseDialogProps {
  onStay: () => void;
  onDiscard: () => void;
}

/** × after a change. */
const CloseDialog: React.FC<CloseDialogProps> = ({ onStay, onDiscard }) => {
  const t = useTranslations('widgets.themes');

  return (
    <EditorDialog
      title={t('confirmCloseCustomizeThemeTitle')}
      text={t('confirmCloseCustomizeThemeDescription')}
      onClose={onStay}
      footer={
        <>
          <Button
            variant="surface"
            className="dp-act--quiet dp-act--danger"
            onClick={onDiscard}
          >
            {t('editor.close.discard')}
          </Button>
          <Button variant="cta" className="!uppercase" onClick={onStay}>
            {t('editor.close.stay')}
          </Button>
        </>
      }
    />
  );
};

export default CloseDialog;
