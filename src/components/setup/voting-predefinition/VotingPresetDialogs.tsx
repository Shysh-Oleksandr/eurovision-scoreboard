'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useEffect, useMemo, useState } from 'react';

import Button from '@/components/common/Button';
import { TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import { toastWithAction } from '@/components/common/ToastBody';
import { languageTag } from '@/i18n/catalog';
import type {
  DetailedVotingPreset,
  TotalsVotingPreset,
} from '@/state/votingPresetsStore';
import { useVotingPresetsStore } from '@/state/votingPresetsStore';

export type VotingPreset = DetailedVotingPreset | TotalsVotingPreset;

type ListProps = {
  isOpen: boolean;
  onClose: () => void;
  onLoad: (preset: VotingPreset) => void;
  onRename: (preset: VotingPreset) => void;
};

/** Every preset, newest first: whole votes and totals in one list. */
export const VotingPresetsDialog: React.FC<ListProps> = ({
  isOpen,
  onClose,
  onLoad,
  onRename,
}) => {
  const t = useTranslations('setup.votingPredefinition.presets');
  const tCommon = useTranslations('common');
  const tConfirm = useTranslations('confirm');
  const locale = useLocale();
  const detailed = useVotingPresetsStore((s) => s.detailedPresets);
  const totals = useVotingPresetsStore((s) => s.totalsPresets);
  const deleteDetailed = useVotingPresetsStore((s) => s.deleteDetailedPreset);
  const deleteTotals = useVotingPresetsStore((s) => s.deleteTotalsPreset);
  const restorePreset = useVotingPresetsStore((s) => s.restorePreset);

  const presets = useMemo(
    () =>
      [...detailed, ...totals].sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt),
      ),
    [detailed, totals],
  );

  const handleDelete = (preset: VotingPreset) => {
    if (preset.kind === 'detailed') deleteDetailed(preset.id);
    else deleteTotals(preset.id);

    toastWithAction({
      message: t('toastPresetDeleted', { name: preset.name }),
      action: tConfirm('undo'),
      doneLabel: tConfirm('undone'),
      onAction: () => restorePreset(preset),
    });
  };

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={t('listTitle')}>
      {presets.length === 0 ? (
        <p className="pb-2 text-[13.5px] font-semibold leading-[1.5] text-white/80">
          {t('noPresetsYet')}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {presets.map((preset) => (
            <li
              key={preset.id}
              className="flex items-center rounded-xl bg-white/[.06] pr-1"
            >
              <button
                type="button"
                className="min-w-0 flex-1 rounded-xl py-2.5 pl-3.5 pr-2 text-left hover:bg-white/[.05]"
                onClick={() => {
                  onLoad(preset);
                  onClose();
                }}
              >
                <span className="block text-[14px] font-extrabold leading-[1.3] [overflow-wrap:anywhere]">
                  {preset.name}
                </span>
                <span className="mt-0.5 block text-[12.5px] font-semibold leading-[1.4] text-white/75">
                  {t(preset.kind === 'totals' ? 'metaTotals' : 'metaVotes', {
                    entries: preset.participantCount,
                    voters: preset.votingCount,
                  })}
                  {', '}
                  {new Date(preset.updatedAt).toLocaleDateString(
                    languageTag(locale),
                    { dateStyle: 'medium' },
                  )}
                </span>
              </button>
              <Button
                variant="quiet"
                size="lg"
                title={t('rename')}
                aria-label={`${t('rename')}: ${preset.name}`}
                Icon={<Pencil className="size-[18px]" />}
                onClick={() => {
                  onRename(preset);
                  onClose();
                }}
              />
              <Button
                variant="quiet"
                size="lg"
                title={tCommon('delete')}
                aria-label={`${tCommon('delete')}: ${preset.name}`}
                Icon={<Trash2 className="size-[18px]" />}
                onClick={() => handleDelete(preset)}
              />
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
};

type NameProps = {
  isOpen: boolean;
  onClose: () => void;
  /** A new preset of the votes on screen, or an old one's new name. */
  mode: 'create' | 'rename';
  initialName: string;
  /** Names a new preset would take over (it then replaces that one). */
  takenNames: string[];
  onConfirm: (name: string) => void;
};

/** A preset's name: a new one's, or a rename, which leaves its votes alone. */
export const VotingPresetNameDialog: React.FC<NameProps> = ({
  isOpen,
  onClose,
  mode,
  initialName,
  takenNames,
  onConfirm,
}) => {
  const t = useTranslations('setup.votingPredefinition.presets');
  const tCommon = useTranslations('common');
  const tConfirm = useTranslations('confirm');
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setName(initialName);
  }, [isOpen, initialName]);

  const trimmed = name.trim();
  const replaces = mode === 'create' && takenNames.includes(trimmed);

  const handleSave = () => {
    if (!trimmed) {
      setError(t('nameRequired'));

      return;
    }
    onConfirm(trimmed);
    onClose();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      overlayClassName="!z-[1002]"
      title={t(mode === 'create' ? 'savePresetTitle' : 'renameTitle')}
      action={{
        label:
          mode === 'rename'
            ? t('rename')
            : replaces
            ? tConfirm('replace')
            : tCommon('save'),
        onClick: handleSave,
      }}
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
        hint={replaces ? t('nameTaken') : undefined}
      />
    </Dialog>
  );
};
