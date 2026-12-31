'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';

export type SaveVotingPresetModalMode = 'create' | 'edit';

type SaveVotingPresetModalProps = {
  isOpen: boolean;
  onClose: () => void;
  mode: SaveVotingPresetModalMode;
  /** Shown when opening create flow */
  defaultName: string;
  /** When editing, initial name (overrides defaultName when set) */
  initialName?: string;
  onConfirm: (trimmedName: string) => void;
};

export const SaveVotingPresetModal: React.FC<SaveVotingPresetModalProps> = ({
  isOpen,
  onClose,
  mode,
  defaultName,
  initialName,
  onConfirm,
}) => {
  const t = useTranslations('setup.votingPredefinition.presets');
  const tCommon = useTranslations('common');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (mode === 'edit' && initialName !== undefined) {
      setName(initialName);
    } else {
      setName(defaultName);
    }
  }, [isOpen, mode, defaultName, initialName]);

  const title = mode === 'create' ? t('savePresetTitle') : t('editPresetTitle');

  const handleSave = () => {
    const trimmed = name.trim();

    if (!trimmed) {
      setError(t('nameRequired'));

      return;
    }
    setError(null);
    onConfirm(trimmed);
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="!z-[1002]"
      title={title}
      action={{ label: tCommon('save'), onClick: handleSave }}
    >
      <TextField
        id="voting-preset-name"
        data-autofocus=""
        label={t('presetName')}
        placeholder={t('presetNamePlaceholder')}
        value={name}
        onValue={(value) => {
          setName(value);
          setError(null);
        }}
        autoComplete="off"
        error={error}
      />
    </Dialog>
  );
};

export default SaveVotingPresetModal;
