import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import Button from '../Button';

import type { ShortcutId } from '@/shortcuts/actions';

interface ModalBottomContentProps {
  onClose: () => void;
  onSave: () => void;
  onDelete?: () => void;
  isSaving?: boolean;
  saveButtonLabel?: string;
  saveButtonText?: string;
  saveButtonIcon?: React.ReactNode;
  saveButtonDisabled?: boolean;
  /** Shows its key on the save button (the caller registers it). */
  saveButtonShortcut?: ShortcutId;
  /** On top of the bar's hairline. */
  className?: string;
}

const ModalBottomContent: React.FC<ModalBottomContentProps> = ({
  onClose,
  onSave,
  onDelete,
  isSaving,
  saveButtonLabel = 'save',
  saveButtonText,
  saveButtonIcon,
  saveButtonDisabled,
  saveButtonShortcut,
  className = 'border-t border-hair',
}) => {
  const t = useTranslations('common');

  return (
    <div
      className={`flex items-center gap-2.5 ${className} px-3.5 pt-[10px] pb-[calc(10px+var(--modal-safe-bottom,0px))] 2cols:px-5 z-30`}
    >
      {onDelete && (
        <Button
          variant="quiet"
          size="lg"
          className="dp-act--danger -ml-2"
          aria-label={t('delete')}
          onClick={onDelete}
          Icon={<Trash2 className="size-[18px]" />}
        >
          <span className="xs:block hidden">{t('delete')}</span>
        </Button>
      )}
      <div className="flex flex-1 min-w-0 justify-end gap-2.5">
        <Button
          variant="quiet"
          size="lg"
          className="max-2cols:flex-1 justify-center px-[18px]"
          onClick={onClose}
        >
          {t('cancel')}
        </Button>
        <Button
          variant="cta"
          size="lg"
          className="max-2cols:flex-1 min-w-0 justify-center gap-2 px-[18px]"
          onClick={onSave}
          isLoading={isSaving}
          disabled={isSaving || saveButtonDisabled}
          Icon={saveButtonIcon}
          shortcut={saveButtonShortcut}
        >
          {saveButtonText ?? t(saveButtonLabel)}
        </Button>
      </div>
    </div>
  );
};

export default ModalBottomContent;
