import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { TextField } from '../common/Field';
import Dialog from '../common/Modal/Dialog';

import { toast } from '@/helpers/toast';
import { useConfirmation } from '@/hooks/useConfirmation';

export interface UserResourceGroupLabels {
  createTitle: string;
  editTitle: string;
  nameRequired: string;
  createdSuccess: string;
  updatedSuccess: string;
  deletedSuccess: string;
  failedSave: string;
  failedDelete: string;
  nameLabel: string;
  namePlaceholder: string;
}

export interface UserResourceGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupToEdit?: { _id: string; name: string } | null;
  labels: UserResourceGroupLabels;
  isSaving: boolean;
  confirmDeleteKey: string;
  confirmDeleteTitle: string;
  confirmDeleteDescription: string;
  onCreate: (name: string) => Promise<unknown>;
  onUpdate: (id: string, name: string) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
}

const UserResourceGroupModal: React.FC<UserResourceGroupModalProps> = ({
  isOpen,
  onClose,
  groupToEdit,
  labels,
  isSaving,
  confirmDeleteKey,
  confirmDeleteTitle,
  confirmDeleteDescription,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const t = useTranslations('common');
  const isEditMode = !!groupToEdit;
  const [name, setName] = useState('');
  // Shown under the field after a save without a name.
  const [nameError, setNameError] = useState(false);
  const { confirm } = useConfirmation();

  useEffect(() => {
    setNameError(false);

    if (groupToEdit) {
      setName(groupToEdit.name);
    } else {
      setName('');
    }
  }, [groupToEdit, isOpen]);

  const handleSave = async () => {
    const trimmed = name.trim();

    if (!trimmed) {
      setNameError(true);
      document.getElementById('resource-group-name')?.focus();

      return;
    }
    try {
      if (isEditMode && groupToEdit) {
        await onUpdate(groupToEdit._id, trimmed);
        toast.success(labels.updatedSuccess);
      } else {
        await onCreate(trimmed);
        toast.success(labels.createdSuccess);
      }
      onClose();
    } catch (error: any) {
      toast(error?.response?.data?.message ?? labels.failedSave, {
        type: 'error',
      });
    }
  };

  const handleDelete = () => {
    if (!groupToEdit) return;
    confirm({
      key: confirmDeleteKey,
      type: 'danger',
      title: confirmDeleteTitle,
      description: confirmDeleteDescription,
      confirmText: t('delete'),
      onConfirm: async () => {
        try {
          await onDelete(groupToEdit._id);
          toast.success(labels.deletedSuccess);
          onClose();
        } catch (error: any) {
          toast(error?.response?.data?.message ?? labels.failedDelete, {
            type: 'error',
          });
        }
      },
    });
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? labels.editTitle : labels.createTitle}
      action={{
        label: t(isEditMode ? 'save' : 'create'),
        onClick: () => void handleSave(),
        isLoading: isSaving,
      }}
      lead={
        isEditMode
          ? { label: t('delete'), onClick: handleDelete, tone: 'danger' }
          : undefined
      }
    >
      <TextField
        id="resource-group-name"
        data-autofocus=""
        label={labels.nameLabel}
        value={name}
        onValue={(value) => {
          setName(value);
          setNameError(false);
        }}
        placeholder={labels.namePlaceholder}
        autoComplete="off"
        error={nameError && labels.nameRequired}
      />
    </Dialog>
  );
};

export default UserResourceGroupModal;
