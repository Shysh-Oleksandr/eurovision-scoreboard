import { Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { EventStage } from '../../models';
import FramedModal from '../common/Modal/FramedModal';

import { useBoardRowLook } from './hub/lineup/useBoardRowLook';
import { moveStage, sortByOrder, targetCount } from './stageOrder';

import { DragGripIcon } from '@/assets/icons/DragGripIcon';
import {
  SortableItem,
  SortableKnob,
  SortableList,
} from '@/components/common/sort/SortableList';
import { useConfirmation } from '@/hooks/useConfirmation';

interface StageReorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  stages: EventStage[];
  /** The stages renumbered (and any target that now runs earlier dropped). */
  onChange: (stages: EventStage[]) => void;
  onDelete: (stageId: string) => void;
}

interface LastMove {
  /** The stages before the move, for Undo. */
  before: EventStage[];
  movedId: string;
  removedTargets: string[];
}

/**
 * The stages in running order as rows (DESIGN.md "Stage editor": the same
 * rows as "Who goes through"): a grip, the stage number as the board's place
 * badge, the name with where its entries go, and a quiet delete. The last
 * stage decides the winner, so it stays last and can't be deleted here.
 */
const StageReorderModal: React.FC<StageReorderModalProps> = ({
  isOpen,
  onClose,
  stages,
  onChange,
  onDelete,
}) => {
  const t = useTranslations('setup.eventSetupModal');
  const tStage = useTranslations('setup.eventStageModal');
  const tSettings = useTranslations('settings.confirmations');
  const tKeep = useTranslations('confirm');
  const { confirm } = useConfirmation();
  const boardRow = useBoardRowLook();

  const [lastMove, setLastMove] = useState<LastMove | null>(null);
  const [announcement, setAnnouncement] = useState('');
  /** The grip to focus again after a keyboard move re-renders the rows. */
  const focusAfterMove = useRef<string | null>(null);
  const gripRefs = useRef(new Map<string, HTMLButtonElement>());

  const { sortable, last } = useMemo(() => {
    const ordered = sortByOrder(stages);

    return {
      sortable: ordered.slice(0, -1),
      last: ordered[ordered.length - 1] as EventStage | undefined,
    };
  }, [stages]);

  const nameOf = (stageId: string) =>
    stages.find((stage) => stage.id === stageId)?.name ?? '';

  useLayoutEffect(() => {
    const id = focusAfterMove.current;

    if (!id) return;
    focusAfterMove.current = null;
    gripRefs.current.get(id)?.focus();
  }, [stages]);

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= sortable.length) return;

    const moved = sortable[from];
    const result = moveStage(stages, from, to);

    onChange(result.stages);
    setLastMove({
      before: stages,
      movedId: moved.id,
      removedTargets: result.removedTargets,
    });
    setAnnouncement(t('stageMovedTo', { stage: moved.name, index: to + 1 }));
  };

  const undo = () => {
    if (!lastMove) return;
    onChange(lastMove.before);
    setLastMove(null);
  };

  const handleGripKey = (event: React.KeyboardEvent, index: number) => {
    const step =
      event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;

    if (!step) return;
    event.preventDefault();
    focusAfterMove.current = sortable[index].id;
    move(index, index + step);
  };

  const handleDelete = (stage: EventStage) => {
    confirm({
      key: 'delete-stage',
      type: 'danger',
      title: tSettings('deleteItem', { name: stage.name }),
      description: tSettings('actionCannotBeUndone'),
      confirmText: tSettings('deleteStage'),
      cancelText: tKeep('keep'),
      onConfirm: () => {
        setLastMove(null);
        onDelete(stage.id);
      },
    });
  };

  // "10 go to Grand Final, 3 to Semi-Final 2": where the stage sends its
  // entries, which is what running order decides.
  const destinations = (stage: EventStage) =>
    (stage.qualifiesTo ?? [])
      .filter(
        (target) => targetCount(target) > 0 && nameOf(target.targetStageId),
      )
      .map((target) =>
        t('stageGoesTo', {
          count: targetCount(target),
          stage: nameOf(target.targetStageId),
        }),
      )
      .join(', ');

  const canReorder = sortable.length > 1;

  const badge = (index: number) => (
    <span
      className={`dp-scoreboard-font grid size-7 flex-none place-items-center text-[12.5px] font-bold tabular-nums bg-countryItem-juryPlaceContainerBg text-countryItem-juryPlaceText ${
        boardRow.rounded ? 'rounded-full' : 'rounded-sm'
      }`}
      style={boardRow.placeStyle}
      aria-hidden="true"
    >
      {String(index).padStart(2, '0')}
    </span>
  );

  const nameBlock = (stage: EventStage) => {
    const line = destinations(stage);

    return (
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="dp-qual-name text-[15px] font-extrabold tracking-[-0.01em]">
          {stage.name}
        </span>
        {line && (
          <span className="text-[12.5px] font-semibold leading-[1.35] text-white/70 text-pretty">
            {line}
          </span>
        )}
      </span>
    );
  };

  const renderRow = (stage: EventStage, index: number) => {
    const moved = lastMove?.movedId === stage.id;
    const grip = (
      <button
        type="button"
        ref={(node) => {
          if (node) gripRefs.current.set(stage.id, node);
          else gripRefs.current.delete(stage.id);
        }}
        className="dp-qual-grip"
        aria-label={t('moveStage', { stage: stage.name })}
        onKeyDown={(event) => handleGripKey(event, index)}
      >
        <DragGripIcon className="size-5" />
      </button>
    );

    return (
      <div
        className={`dp-qual-row dp-reorder-row ${moved ? 'is-moved' : ''}`}
        data-stage-id={stage.id}
      >
        {canReorder ? (
          <SortableKnob>{grip}</SortableKnob>
        ) : (
          <span className="dp-qual-grip" aria-hidden="true" />
        )}
        {badge(index + 1)}
        {nameBlock(stage)}
        <button
          type="button"
          onClick={() => handleDelete(stage)}
          className="dp-qual-clear dp-reorder-delete"
          aria-label={t('deleteStageNamed', { stage: stage.name })}
          title={tStage('deleteStage')}
        >
          <Trash2 className="size-[18px]" aria-hidden="true" />
        </button>
      </div>
    );
  };

  return (
    <FramedModal
      isOpen={isOpen}
      onClose={onClose}
      title={t('reorderStages')}
      withBlur
      widthClassName="2cols:!w-[min(100%,480px)] 2cols:!max-w-[480px]"
      heightClassName="2cols:!h-auto 2cols:!max-h-[calc(100dvh-120px)]"
      panelClassName="px-4 pb-5 pt-1 2cols:px-[22px] 2cols:pb-6"
    >
      <p className="mb-3 text-[13px] font-semibold leading-[1.45] text-white/75 text-pretty">
        {canReorder ? tStage('dragHint') : t('reorderNeedsStages')}
      </p>

      <div className="dp-qual-list flex flex-col gap-1.5">
        <SortableList
          onSortEnd={move}
          className="flex flex-col gap-1.5"
          draggedItemClassName="dp-qual-dragged"
        >
          {sortable.map((stage, index) => (
            <SortableItem key={stage.id}>
              {renderRow(stage, index)}
            </SortableItem>
          ))}
        </SortableList>

        {/* The last stage decides the winner: it always runs last. */}
        {last && (
          <div className="dp-qual-row dp-reorder-row is-last">
            <span className="dp-qual-grip" aria-hidden="true" />
            {badge(sortable.length + 1)}
            {nameBlock(last)}
            <span className="dp-qual-note">{t('runsLast')}</span>
          </div>
        )}
      </div>

      {lastMove && lastMove.removedTargets.length > 0 && (
        <div className="mt-3 flex items-center gap-3 px-1">
          <p className="min-w-0 flex-1 text-[12.5px] font-semibold leading-[1.4] text-white/80 text-pretty">
            {tStage('qualifiersRemoved', {
              count: lastMove.removedTargets.length,
              stages: lastMove.removedTargets.join(', '),
            })}
          </p>
          <button type="button" onClick={undo} className="dp-qual-undo">
            {tStage('undo')}
          </button>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </FramedModal>
  );
};

export default StageReorderModal;
