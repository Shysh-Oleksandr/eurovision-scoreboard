'use client';
import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import { JurorMark } from './JurorMark';

import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';
import { Input } from '@/components/Input';
import EntryActionBar from '@/components/setup/custom-entry/EntryActionBar';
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
    <Modal
      isOpen={!!juror}
      onClose={onClose}
      // Above the stage setup it opens from (`PostSetupModal`, 1002).
      overlayClassName="!z-[1003]"
      containerClassName="!w-[min(100%,460px)]"
      contentClassName="text-white narrow-scrollbar dp-flat"
      fullScreenOnPhone
      ariaLabelledBy="editJuror-title"
      bottomContent={
        <EntryActionBar
          leading={
            <Button
              variant="surface"
              size="lg"
              className="dp-act--quiet dp-act--danger -ml-2.5"
              Icon={<Trash2 className="size-[18px]" />}
              onClick={onRemove}
              aria-label={t('remove')}
            >
              <span className="dp-entry-bar-label">{t('remove')}</span>
            </Button>
          }
          onCancel={onClose}
          onSave={save}
          isSaving={false}
          saveDisabled={!hasChanges || badLink}
        />
      }
    >
      <form
        className="flex flex-col"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <h2 id="editJuror-title" className="mb-1.5 text-2xl font-bold">
          {t('title')}
        </h2>
        <p className="mb-5 text-balance text-sm leading-snug text-white/70">
          {t('intro')}
        </p>

        <div className="mb-6 flex items-center gap-3">
          <JurorMark juror={jurorAsVoter(next)} size={56} />
          <span className="min-w-0 truncate text-[17px] font-extrabold">
            {next.name}
          </span>
        </div>

        <label htmlFor="editJuror-name" className="mb-2 font-medium text-white">
          {tCommon('name')}
        </label>
        <Input
          id="editJuror-name"
          type="text"
          value={name}
          maxLength={MAX_JUROR_NAME}
          onChange={(e) => setName(e.target.value)}
          placeholder={shown.name}
          autoComplete="off"
          className="h-12"
        />

        <label
          htmlFor="editJuror-picture"
          className="mb-2 mt-6 font-medium text-white"
        >
          {t('picture')}
        </label>
        <Input
          id="editJuror-picture"
          type="url"
          inputMode="url"
          value={picture}
          maxLength={MAX_JUROR_PICTURE}
          onChange={(e) => setPicture(e.target.value)}
          placeholder="https://"
          autoComplete="off"
          aria-describedby="editJuror-picture-hint"
          aria-invalid={badLink || undefined}
          className="h-12"
        />
        <span
          id="editJuror-picture-hint"
          className={`mt-2 text-balance text-sm leading-snug ${
            badLink ? 'text-[color:var(--badge-red-ink)]' : 'text-white/60'
          }`}
        >
          {badLink ? t('pictureInvalid') : t('pictureHint')}
        </span>
      </form>
    </Modal>
  );
};

export default EditJurorDialog;
