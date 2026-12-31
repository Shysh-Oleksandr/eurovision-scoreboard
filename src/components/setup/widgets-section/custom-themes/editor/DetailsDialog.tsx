import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';

import type { ThemeDraft } from '../draft/model';

import { useThemeGroupsQuery } from '@/api/themes';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import Dialog from '@/components/common/Modal/Dialog';
import { SwitchRow } from '@/components/common/Switch';
import {
  Field,
  FieldError,
  INPUT_CLASS,
} from '@/components/setup/widgets-section/contests/dialogFields';
import { useAuthStore } from '@/state/useAuthStore';

export type ThemeDetails = Pick<
  ThemeDraft,
  'name' | 'description' | 'groupId' | 'isPublic'
>;

interface DetailsDialogProps {
  details: ThemeDetails;
  /**
   * `save`: a new theme's Save, with "Use it on the scoreboard".
   * `details`: a saved theme's name and details; Save is in the header.
   */
  purpose: 'save' | 'details';
  /** Opened by a save that needs a name. */
  isNameMissing?: boolean;
  /** A copy that still looks like its source: it can only be private. */
  isUnchangedCopy: boolean;
  isSaving: boolean;
  /** Offline: nothing saves. */
  isOffline: boolean;
  onClose: () => void;
  onSubmit: (details: ThemeDetails, options: { apply: boolean }) => void;
}

const DetailsDialog: React.FC<DetailsDialogProps> = ({
  details,
  purpose,
  isNameMissing = false,
  isUnchangedCopy,
  isSaving,
  isOffline,
  onClose,
  onSubmit,
}) => {
  const t = useTranslations('widgets.themes');
  const tc = useTranslations('common');
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const user = useAuthStore((s) => s.user);
  const { data: groups = [] } = useThemeGroupsQuery(!!user);
  const [form, setForm] = useState<ThemeDetails>(() => ({
    name: details.name,
    description: details.description,
    groupId: details.groupId,
    isPublic: details.isPublic,
  }));
  const [apply, setApply] = useState(true);
  const [isNameWrong, setIsNameWrong] = useState(isNameMissing);
  const change = (patch: Partial<ThemeDetails>) =>
    setForm((current) => ({ ...current, ...patch }));
  const isPublic = form.isPublic && !isUnchangedCopy;
  const isSave = purpose === 'save';

  const groupOptions = useMemo(
    () => [
      { value: '', label: t('groups.noGroup') },
      ...groups.map((group) => ({ value: group._id, label: group.name })),
    ],
    [groups, t],
  );

  // The keyboard comes up on phones only when it's asked for.
  useEffect(() => {
    if (isNameMissing || window.matchMedia('(pointer: fine)').matches) {
      nameRef.current?.focus({ preventScroll: true });
    }
  }, [isNameMissing]);

  const submit = () => {
    const name = form.name.trim();

    if (!name) {
      setIsNameWrong(true);
      nameRef.current?.focus();

      return;
    }
    if (isSaving || (isSave && isOffline)) return;

    onSubmit({ ...form, name, isPublic }, { apply });
  };

  return (
    <Dialog
      isOpen
      onClose={onClose}
      overlayClassName="!z-[1003]"
      title={t(isSave ? 'editor.save.title' : 'editor.save.detailsTitle')}
      action={{
        label: isSave ? t('editor.save.title') : tc('done'),
        onClick: submit,
        disabled: isSave && isOffline,
        isLoading: isSaving,
      }}
    >
      <div className="flex flex-col gap-3">
        <Field label={tc('name')} htmlFor={`${id}-name`} invalid={isNameWrong}>
          <input
            ref={nameRef}
            id={`${id}-name`}
            value={form.name}
            onChange={(e) => {
              change({ name: e.target.value });
              if (e.target.value.trim()) setIsNameWrong(false);
            }}
            autoComplete="off"
            enterKeyHint={isSave ? 'done' : 'next'}
            placeholder={t('editor.save.namePlaceholder')}
            aria-invalid={isNameWrong || undefined}
            aria-describedby={isNameWrong ? `${id}-name-error` : undefined}
            className={INPUT_CLASS}
          />
        </Field>
        {isNameWrong && (
          <FieldError id={`${id}-name-error`}>
            {t('editor.save.nameMissing')}
          </FieldError>
        )}
        <Field label={tc('description')} htmlFor={`${id}-description`}>
          <textarea
            id={`${id}-description`}
            value={form.description}
            onChange={(e) => change({ description: e.target.value })}
            rows={2}
            placeholder={t('editor.save.optional')}
            className={`${INPUT_CLASS} resize-none !leading-5 py-0.5`}
          />
        </Field>
        {groups.length > 0 && (
          <CustomSelect
            label={t('groups.groupLabel')}
            withIndicator={false}
            options={groupOptions}
            value={form.groupId}
            onChange={(groupId) => change({ groupId })}
            id={`${id}-group`}
          />
        )}
        <SwitchRow
          label={t('editor.save.public')}
          hint={t(
            isUnchangedCopy
              ? 'editor.save.unchangedCopy'
              : 'editor.save.publicHint',
          )}
          isOn={isPublic}
          disabled={isUnchangedCopy}
          onChange={(next) => change({ isPublic: next })}
        />
        {isSave && (
          <SwitchRow
            label={t('editor.save.apply')}
            isOn={apply}
            onChange={setApply}
          />
        )}
      </div>
    </Dialog>
  );
};

export default DetailsDialog;
