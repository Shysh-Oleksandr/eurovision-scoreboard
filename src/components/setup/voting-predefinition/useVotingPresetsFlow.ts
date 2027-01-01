import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  applyDetailedPresetToStageVotes,
  hasAnyStageVotes,
  totalsPresetRows,
} from './presetMappers';
import type { VotingPreset } from './VotingPresetDialogs';

import { toast } from '@/helpers/toast';
import type { EventStage, VotingCountry } from '@/models';
import type { PointsItem } from '@/state/generalStore';
import type {
  ManualShareTotalsRow,
  StageVotes,
} from '@/state/scoreboard/types';
import {
  buildDefaultPresetName,
  buildDetailedPresetPayload,
  ensureUniquePresetName,
  useVotingPresetsStore,
} from '@/state/votingPresetsStore';

type Rows = Record<string, ManualShareTotalsRow>;

type UseVotingPresetsFlowArgs = {
  /** The stage as it's played: its voting mode and voter channels up to date. */
  stage: EventStage;
  contestName: string;
  contestYear: string;
  votingCountries: VotingCountry[];
  pointsSystem: PointsItem[];
  votes: Partial<StageVotes> | null;
  /** What a preset saved on the Totals tab holds. */
  getTotals: () => { rows: Rows; typed: Rows };
  onLoadVotes: (votes: Partial<StageVotes>, name: string) => void;
  onLoadTotals: (rows: Rows, typed: Rows, name: string) => void;
};

/** Which name dialog is open: a new preset's, or a rename. */
type Naming =
  | { mode: 'create'; kind: VotingPreset['kind']; initialName: string }
  | { mode: 'rename'; preset: VotingPreset; initialName: string };

/**
 * Presets (docs/voting-predefinition.md §7): the Totals tab saves totals, the
 * others every vote. Loading goes through the same Undo as any other change.
 */
export function useVotingPresetsFlow({
  stage,
  contestName,
  contestYear,
  votingCountries,
  pointsSystem,
  votes,
  getTotals,
  onLoadVotes,
  onLoadTotals,
}: UseVotingPresetsFlowArgs) {
  const t = useTranslations('setup.votingPredefinition.presets');
  const store = useVotingPresetsStore();
  const [naming, setNaming] = useState<Naming | null>(null);
  const [isNaming, setIsNaming] = useState(false);
  const [isListOpen, setIsListOpen] = useState(false);

  const listOf = (kind: VotingPreset['kind']): VotingPreset[] =>
    kind === 'detailed' ? store.detailedPresets : store.totalsPresets;

  const openName = (next: Naming) => {
    setNaming(next);
    setIsNaming(true);
  };

  const openSave = (kind: VotingPreset['kind']) =>
    openName({
      mode: 'create',
      kind,
      initialName: ensureUniquePresetName(
        buildDefaultPresetName(stage.name, contestName, contestYear),
        listOf(kind).map((preset) => preset.name),
      ),
    });

  const rename = (preset: VotingPreset, name: string) => {
    if (preset.kind === 'detailed') {
      store.updateDetailedPreset(preset.id, { name });
    } else {
      store.updateTotalsPreset(preset.id, { name });
    }
  };

  /** A preset of what's on screen; one of the same kind and name is replaced. */
  const save = (kind: VotingPreset['kind'], name: string) => {
    const meta = {
      name,
      sourceStageId: stage.id,
      sourceStageName: stage.name,
      sourceContestName: contestName,
      sourceContestYear: contestYear,
      participantCount: stage.countries.length,
      votingCount: votingCountries.length,
    };
    const old = listOf(kind).find((preset) => preset.name === name);

    if (kind === 'detailed') {
      const payload = buildDetailedPresetPayload(
        votes,
        stage.votingMode,
        pointsSystem.map(({ id, value, showDouzePoints }) => ({
          id,
          value,
          showDouzePoints,
        })),
      );

      if (old) store.updateDetailedPreset(old.id, { ...meta, payload });
      else store.createDetailedPreset({ ...meta, payload });
    } else {
      const { rows, typed } = getTotals();
      const payload = {
        votingMode: stage.votingMode,
        rows,
        ...(Object.keys(typed).length > 0 ? { typed } : {}),
      };

      if (old) store.updateTotalsPreset(old.id, { ...meta, payload });
      else store.createTotalsPreset({ ...meta, payload });
    }
    toast.success(t('toastPresetCreated', { name }));
  };

  const load = (preset: VotingPreset) => {
    if (preset.kind === 'detailed') {
      const loaded = applyDetailedPresetToStageVotes(
        { ...stage, votingCountries },
        preset.payload,
        pointsSystem,
      );

      if (hasAnyStageVotes(loaded)) {
        onLoadVotes(loaded, preset.name);

        return;
      }
    } else {
      const rows = totalsPresetRows(stage, preset.payload);

      if (Object.keys(rows).length > 0) {
        onLoadTotals(
          rows,
          preset.payload.typed
            ? totalsPresetRows(stage, preset.payload, preset.payload.typed)
            : rows,
          preset.name,
        );

        return;
      }
    }
    toast.info(t('nothingFits', { name: preset.name }));
  };

  return {
    openSave,
    openList: () => setIsListOpen(true),
    listProps: {
      isOpen: isListOpen,
      onClose: () => setIsListOpen(false),
      onLoad: load,
      onRename: (preset: VotingPreset) =>
        openName({ mode: 'rename', preset, initialName: preset.name }),
    },
    nameProps: {
      isOpen: isNaming,
      onClose: () => setIsNaming(false),
      mode: naming?.mode ?? 'create',
      initialName: naming?.initialName ?? '',
      takenNames:
        naming?.mode === 'create'
          ? listOf(naming.kind).map((preset) => preset.name)
          : [],
      onConfirm: (name: string) => {
        if (naming?.mode === 'rename') rename(naming.preset, name);
        else if (naming) save(naming.kind, name);
      },
    },
  };
}
