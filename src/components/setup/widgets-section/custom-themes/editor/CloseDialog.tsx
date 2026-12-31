import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { useThemeDraft } from '../draft/ThemeDraftProvider';

import EditorDialog from './EditorDialog';

import Button from '@/components/common/Button';
import { toast } from '@/helpers/toast';

interface CloseDialogProps {
  isNew: boolean;
  /** Signed out there's no draft to keep. */
  canKeep: boolean;
  /** Keeps the draft; false when the device didn't take it. */
  onKeep: () => Promise<boolean>;
  onStay: () => void;
  onDiscard: () => void;
}

/** × after a change. */
const CloseDialog: React.FC<CloseDialogProps> = ({
  isNew,
  canKeep,
  onKeep,
  onStay,
  onDiscard,
}) => {
  const t = useTranslations('widgets.themes.editor.close');
  const hasVideo = useThemeDraft((d) => !!d.backgrounds.video.file);
  const [isKeeping, setIsKeeping] = useState(false);

  const keep = async () => {
    setIsKeeping(true);
    if (await onKeep()) return;

    setIsKeeping(false);
    toast.error(t('keepFailed'));
  };

  return (
    <EditorDialog
      title={t('title')}
      text={
        canKeep
          ? [t(isNew ? 'textNew' : 'text'), hasVideo && t('noVideo')]
              .filter(Boolean)
              .join(' ')
          : t('textSignedOut')
      }
      onClose={onStay}
      footer={
        <>
          <Button
            variant="surface"
            className="dp-act--quiet dp-act--danger"
            onClick={onDiscard}
          >
            {t('discard')}
          </Button>
          <Button
            variant={canKeep ? 'surface' : 'cta'}
            className={canKeep ? 'dp-act--quiet' : '!uppercase'}
            onClick={onStay}
          >
            {t('stay')}
          </Button>
          {canKeep && (
            <Button
              variant="cta"
              className="!uppercase"
              isLoading={isKeeping}
              onClick={() => void keep()}
            >
              {t('keep')}
            </Button>
          )}
        </>
      }
    />
  );
};

export default CloseDialog;
