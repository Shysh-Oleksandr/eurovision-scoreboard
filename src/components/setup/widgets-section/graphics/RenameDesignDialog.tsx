'use client';
import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import { TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import type { DesignRecord } from '@/graphics/storage/designsDb';

const RenameDesignDialog: React.FC<{
  /** The draft to rename; null while closed. */
  record: DesignRecord | null;
  onRename: (record: DesignRecord, name: string) => void;
  onClose: () => void;
}> = ({ record, onRename, onClose }) => {
  const t = useTranslations('graphics.gallery');
  const [edited, setEdited] = useState<{ id: string; name: string } | null>(
    null,
  );
  // Another draft starts from its own name, not from what was typed before.
  const name =
    record && edited?.id === record.id ? edited.name : record?.name ?? '';
  const trimmed = name.trim();
  const close = () => {
    setEdited(null);
    onClose();
  };

  return (
    <Dialog
      isOpen={!!record}
      onClose={close}
      title={t('renameTitle')}
      width={420}
      action={{
        label: t('rename'),
        disabled: !trimmed || trimmed === record?.name,
        onClick: () => {
          if (!record || !trimmed) return;
          onRename(record, trimmed);
          close();
        },
      }}
    >
      <TextField
        label={t('renamePrompt')}
        value={name}
        maxLength={80}
        autoComplete="off"
        data-autofocus
        onFocus={(e) => e.target.select()}
        onValue={(value) => record && setEdited({ id: record.id, name: value })}
      />
    </Dialog>
  );
};

export default RenameDesignDialog;
