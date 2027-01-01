'use client';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';
import { FormProvider } from 'react-hook-form';

import { EventStage } from '../../../models';
import Dialog from '../../common/Modal/Dialog';

import EventStageSettings from './EventStageSettings';
import {
  stageFormFingerprint,
  useEventStageForm,
} from './hooks/useEventStageForm';

import { useConfirmation } from '@/hooks/useConfirmation';

interface EventStageModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    stage: Omit<EventStage, 'countries' | 'isOver' | 'isJuryVoting'>,
    eventsOrder: string[],
  ) => void;
  onDelete: (stageId: string) => void;
  eventStageToEdit?: EventStage;
  localEventStagesLength: number;
}

const EventStageModal: React.FC<EventStageModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onDelete,
  eventStageToEdit,
  localEventStagesLength,
}) => {
  const t = useTranslations();
  const isEditMode = !!eventStageToEdit;
  const [shouldClose, setShouldClose] = useState(false);

  const { confirm } = useConfirmation();

  const {
    form,
    onSubmit,
    isEditMode: isEditModeFromHook,
    isLastStage,
    openedFingerprint,
  } = useEventStageForm({
    eventStageToEdit,
    localEventStagesLength,
    isOpen,
  });

  // Editing: Save waits for a change. Adding: the defaults are a stage.
  const values = form.watch();
  const hasChanges =
    !isEditMode ||
    openedFingerprint === null ||
    stageFormFingerprint(values) !== openedFingerprint;

  const handleTriggerClose = () => {
    setShouldClose(true);
  };

  const handleSave = () => {
    if (!hasChanges) return;

    form.handleSubmit((data) => {
      const result = onSubmit(data);

      handleTriggerClose();

      setTimeout(
        () => {
          if (result) {
            onSave(result, data.eventsOrder);
          }
          // Prevent displaying the new stage in the list before the modal is closed
        },
        isEditMode ? 0 : 200,
      );
    })();
  };

  const handleDelete = () => {
    if (!eventStageToEdit) return;

    confirm({
      key: 'delete-stage',
      type: 'danger',
      title: t('settings.confirmations.deleteItem', {
        name: eventStageToEdit.name,
      }),
      description: t('settings.confirmations.actionCannotBeUndone'),
      confirmText: t('settings.confirmations.deleteStage'),
      cancelText: t('confirm.keep'),
      onConfirm: () => {
        onDelete(eventStageToEdit.id);
        handleTriggerClose();
      },
    });
  };

  const canDelete = !!eventStageToEdit && !isLastStage;

  return (
    <Dialog
      isOpen={isOpen && !shouldClose}
      onClose={handleTriggerClose}
      onClosed={onClose}
      width={500}
      title={t(
        isEditModeFromHook
          ? 'setup.eventStageModal.editStage'
          : 'setup.eventStageModal.addStage',
      )}
      action={{
        label: t('common.save'),
        onClick: handleSave,
        disabled: !hasChanges,
      }}
      lead={
        canDelete
          ? {
              label: t('setup.eventStageModal.deleteStage'),
              icon: <Trash2 className="size-[18px]" />,
              onClick: handleDelete,
              tone: 'danger',
            }
          : undefined
      }
    >
      <FormProvider {...(form as any)}>
        <EventStageSettings
          isEditMode={isEditModeFromHook}
          isLastStage={isLastStage}
          eventStageToEdit={eventStageToEdit}
        />
      </FormProvider>
    </Dialog>
  );
};

export default EventStageModal;
