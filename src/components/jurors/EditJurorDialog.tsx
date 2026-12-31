'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import { JurorMark } from './JurorMark';

import { TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import type { Juror } from '@/models';
import {
  jurorAsVoter,
  MAX_JUROR_NAME,
  MAX_JUROR_PICTURE,
  normalizeJuror,
} from '@/state/jurors';

interface EditJurorDialogProps {
  /** The juror being edited; null closes the dialog. */
  juror: Juror | null;
  onClose: () => void;
  onSave: (fields: Pick<Juror, 'name' | 'picture'>) => void;
  /** Remove from the contest: out of every stage, with an Undo line. */
  onRemove: () => void;
}

const isBadLink = (link: string) => {
  if (!link) return false;
  try {
    return new URL(link).protocol !== 'https:';
  } catch {
    return true;
  }
};

/**
 * Edit juror (docs/jurors.md): its name and picture link, with the mark it
 * will have, and Remove from the contest. Changes apply to the contest at
 * once, in every stage it votes in.
 */
const EditJurorDialog: React.FC<EditJurorDialogProps> = ({
  juror,
  onClose,
  onSave,
  onRemove,
}) => {
  const t = useTranslations('setup.jurorDialog');
  const tCommon = useTranslations('common');
  const [name, setName] = useState('');
  const [picture, setPicture] = useState('');
  const shownRef = useRef<string | null>(null);

  // Start again from the juror each time the dialog opens for one.
  useEffect(() => {
    if (!juror) {
      shownRef.current = null;

      return;
    }
    if (shownRef.current === juror.code) return;
    shownRef.current = juror.code;
    setName(juror.name);
    setPicture(juror.picture ?? '');
  }, [juror]);

  const last = useRef<Juror | null>(null);

  if (juror) last.current = juror;
  const shown = juror ?? last.current;

  if (!shown) return null;

  const link = picture.trim();
  const badLink = isBadLink(link);
  const next = normalizeJuror({
    code: shown.code,
    name,
    picture: badLink ? undefined : link,
  });
  const hasChanges =
    next.name !== shown.name || (next.picture ?? '') !== (shown.picture ?? '');
  const save = () => {
    if (!hasChanges || badLink) return;
    onSave({
      name: next.name,
      ...(next.picture ? { picture: next.picture } : {}),
    });
  };

  return (
    <Dialog
      isOpen={!!juror}
      onClose={onClose}
      // Above the stage setup it opens from (`PostSetupModal`, 1002).
      overlayClassName="!z-[1003]"
      picture={<JurorMark juror={jurorAsVoter(next)} size={48} />}
      title={t('title')}
      text={t('intro')}
      action={{
        label: tCommon('save'),
        onClick: save,
        disabled: !hasChanges || badLink,
      }}
      lead={{ label: t('remove'), onClick: onRemove, tone: 'danger' }}
    >
      <div className="flex flex-col gap-3">
        <TextField
          id="editJuror-name"
          label={tCommon('name')}
          value={name}
          maxLength={MAX_JUROR_NAME}
          onValue={setName}
          placeholder={shown.name}
          autoComplete="off"
        />
        <TextField
          id="editJuror-picture"
          label={t('picture')}
          type="url"
          inputMode="url"
          value={picture}
          maxLength={MAX_JUROR_PICTURE}
          onValue={setPicture}
          placeholder="https://"
          autoComplete="off"
          hint={t('pictureHint')}
          error={badLink && t('pictureInvalid')}
        />
      </div>
    </Dialog>
  );
};

export default EditJurorDialog;
