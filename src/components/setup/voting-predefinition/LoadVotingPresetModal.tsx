'use client';

import { Pencil, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import Button from '@/components/common/Button';
import Dialog from '@/components/common/Modal/Dialog';
import { toastWithAction } from '@/components/common/ToastBody';
import { languageTag } from '@/i18n/catalog';
import type {
  DetailedVotingPreset,
  TotalsVotingPreset,
} from '@/state/votingPresetsStore';
import { useVotingPresetsStore } from '@/state/votingPresetsStore';

type PresetKind = 'detailed' | 'totals';

type VotingPresetRow = DetailedVotingPreset | TotalsVotingPreset;

type LoadVotingPresetModalProps = {
  isOpen: boolean;
  onClose: () => void;
  presetKind: PresetKind;
  onLoad: (preset: VotingPresetRow) => void;
  onEdit: (preset: VotingPresetRow) => void;
};

export const LoadVotingPresetModal: React.FC<LoadVotingPresetModalProps> = ({
  isOpen,
  onClose,
  presetKind,
  onLoad,
  onEdit,
}) => {
  const t = useTranslations('setup.votingPredefinition.presets');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const tConfirm = useTranslations('confirm');

  const detailedList = useVotingPresetsStore((s) => s.detailedPresets);
  const totalsList = useVotingPresetsStore((s) => s.totalsPresets);
  const deleteDetailed = useVotingPresetsStore((s) => s.deleteDetailedPreset);
  const restorePreset = useVotingPresetsStore((s) => s.restorePreset);
  const deleteTotals = useVotingPresetsStore((s) => s.deleteTotalsPreset);

  const presets = useMemo(() => {
    const raw = presetKind === 'detailed' ? detailedList : totalsList;

    return [...raw].sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }, [presetKind, detailedList, totalsList]);

  const title =
    presetKind === 'detailed'
      ? t('loadDetailedPresetsTitle')
      : t('loadTotalsPresetsTitle');

  const handleDelete = (preset: VotingPresetRow) => {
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
    <Dialog isOpen={isOpen} onClose={onClose} title={title}>
      {presets.length === 0 ? (
        <p className="py-8 text-center text-[14px] font-semibold text-white/80">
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
                  {[
                    `${preset.sourceStageName}, ${preset.sourceContestName} ${preset.sourceContestYear}`.trim(),
                    `${t('metaParticipants')}: ${preset.participantCount}`,
                    `${t('metaVoters')}: ${preset.votingCount}`,
                    new Date(preset.createdAt).toLocaleDateString(
                      languageTag(locale),
                      { dateStyle: 'medium' },
                    ),
                  ].join(', ')}
                </span>
              </button>
              <Button
                variant="quiet"
                size="lg"
                title={t('edit')}
                Icon={<Pencil className="size-[18px]" />}
                onClick={() => {
                  onEdit(preset);
                  onClose();
                }}
              />
              <Button
                variant="quiet"
                size="lg"
                title={tCommon('delete')}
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

export default LoadVotingPresetModal;
