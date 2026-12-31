import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { useThemeDraft } from '../draft/ThemeDraftProvider';

import Dialog from '@/components/common/Modal/Dialog';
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
    <Dialog
      isOpen
      onClose={onStay}
      overlayClassName="!z-[1003]"
      title={t('title')}
      text={
        canKeep
          ? [t(isNew ? 'textNew' : 'text'), hasVideo && t('noVideo')]
              .filter(Boolean)
              .join(' ')
          : t('textSignedOut')
      }
      lead={{ label: t('discard'), onClick: onDiscard, tone: 'danger' }}
      cancel={canKeep ? { label: t('stay') } : null}
      action={
        canKeep
          ? {
              label: t('keep'),
              onClick: () => void keep(),
              isLoading: isKeeping,
            }
          : { label: t('stay'), onClick: onStay }
      }
    />
  );
};

export default CloseDialog;
