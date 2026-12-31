import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useGeneralStore } from '@/state/generalStore';
import { DiasporaCustomGroup } from '@/state/scoreboard/diaspora';

interface CustomGroupEditModalProps {
  group: DiasporaCustomGroup;
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Rename-or-delete dialog for a custom bloc, opened from the pencil button in
 * the card header. Deleting removes the bloc (and unmounts its card).
 */
export const CustomGroupEditModal: React.FC<CustomGroupEditModalProps> = ({
  group,
  isOpen,
  onClose,
}) => {
  const t = useTranslations('settings.relations');
  const tConfirm = useTranslations('settings.confirmations');
  const { confirm } = useConfirmation();
  const updateGroup = useGeneralStore((s) => s.updateDiasporaCustomGroup);
  const removeGroup = useGeneralStore((s) => s.removeDiasporaCustomGroup);

  const [name, setName] = useState(group.name);

  // Re-seed the input to the current name each time the dialog opens.
  useEffect(() => {
    if (isOpen) setName(group.name);
  }, [isOpen, group.name]);

  const save = () => {
    const next = name.trim();

    if (next) updateGroup(group.id, { name: next });
    onClose();
  };

  const remove = () =>
    confirm({
      key: 'delete-bloc',
      type: 'danger',
      title: tConfirm('deleteItem', { name: group.name }),
      description: tConfirm('actionCannotBeUndone'),
      confirmText: t('deleteBloc'),
      onConfirm: () => {
        removeGroup(group.id);
        onClose();
      },
    });

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="!z-[1002]"
      title={t('editBloc')}
      action={{
        label: t('save'),
        onClick: save,
        disabled: name.trim().length === 0,
      }}
      lead={{ label: t('deleteBloc'), onClick: remove, tone: 'danger' }}
    >
      <TextField
        data-autofocus=""
        label={t('blocName')}
        value={name}
        onValue={setName}
        placeholder={t('blocNamePlaceholder')}
        autoComplete="off"
      />
    </Dialog>
  );
};
