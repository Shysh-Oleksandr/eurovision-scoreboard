'use client';

import { useTranslations } from 'next-intl';
import React, { useId, useMemo, useState } from 'react';

import ChoiceRow from '@/components/common/ChoiceRow';
import CustomSelect, {
  type Option,
} from '@/components/common/customSelect/CustomSelect';
import Dialog from '@/components/common/Modal/Dialog';
import Segmented from '@/components/common/Segmented';
import { toastWithAction } from '@/components/common/ToastBody';
import { getFlagPath } from '@/helpers/getFlagPath';
import { toast } from '@/helpers/toast';
import type { EventStage, WithdrawalLabel } from '@/models';
import { playHaptic } from '@/native/haptics';
import {
  findNextInLine,
  findQualifiedFrom,
  MIN_STAGE_ENTRIES,
  stagesWithQualifiersSent,
} from '@/state/scoreboard/withdrawal';
import { useScoreboardStore } from '@/state/scoreboardStore';
import {
  getWithdrawableStagesOnBoard,
  withdrawEntryOnBoard,
} from '@/state/withdrawEntryOnBoard';
import { useWithdrawStore } from '@/state/withdrawStore';

const flagClassName = (_option: Option, type: 'display' | 'select') =>
  type === 'display' ? '!h-4 rounded-[2px]' : 'w-8 h-6';

const keyOf = (stageId: string, code: string) => `${stageId}\n${code}`;

/**
 * Withdraw or disqualify (docs/withdrawals.md): takes an entry out of a
 * stage that hasn't started. The next in line from the stage it qualified
 * from takes its place by default; it can be left empty instead. The label
 * only changes how it's shown (WD / DQ where its points were), and it keeps
 * voting unless unticked. One undo step, offered again in the toast.
 */
const WithdrawEntryModal: React.FC = () => {
  const t = useTranslations('withdraw');
  const ids = useId();
  const request = useWithdrawStore((state) => state.request);
  const close = useWithdrawStore((state) => state.close);

  // The board as it is when the dialog opens (a finished stage's qualifiers
  // already counted in, as Continue would).
  const [board] = useState(() => {
    const state = useScoreboardStore.getState();

    return {
      all: stagesWithQualifiersSent(state),
      stages: getWithdrawableStagesOnBoard(state).filter(
        (stage) => !request?.stageId || stage.id === request.stageId,
      ),
      predefinedVotes: state.predefinedVotes,
    };
  });

  const [picked, setPicked] = useState('');
  const [replace, setReplace] = useState(true);
  const [label, setLabel] = useState<WithdrawalLabel>('withdrawn');
  const [votes, setVotes] = useState(true);

  const [stageId, code] = picked ? picked.split('\n') : ['', ''];
  const stage: EventStage | undefined = board.stages.find(
    (s) => s.id === stageId,
  );
  const entry = stage?.countries.find((c) => c.code === code);

  const nextInLine = useMemo(
    () =>
      stage && entry
        ? findNextInLine(board.all, stage.id, entry.code, board.predefinedVotes)
        : null,
    [board, stage, entry],
  );
  const qualifiedFrom = useMemo(
    () =>
      stage && entry
        ? findQualifiedFrom(board.all, stage.id, entry.code)
        : null,
    [board, stage, entry],
  );

  const canLeaveEmpty =
    !!stage && stage.countries.length - 1 >= MIN_STAGE_ENTRIES;
  const replaces = !!nextInLine && replace;
  const canConfirm = !!entry && (replaces || canLeaveEmpty);

  const placeholder: Option = {
    label: t('choose'),
    value: '',
    color: 'transparent',
    noIndicator: true,
  };
  const optionsOf = (s: EventStage): Option[] =>
    [...s.countries]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => ({
        label: c.name,
        value: keyOf(s.id, c.code),
        imageUrl: getFlagPath(c),
      }));
  const groups =
    board.stages.length > 1
      ? [
          { label: '', options: [placeholder] },
          ...board.stages.map((s) => ({
            label: s.name,
            options: optionsOf(s),
          })),
        ]
      : undefined;
  const options = groups
    ? groups.flatMap((g) => g.options)
    : [placeholder, ...(board.stages[0] ? optionsOf(board.stages[0]) : [])];

  const confirm = () => {
    if (!stage || !entry || !canConfirm) return;

    const result = withdrawEntryOnBoard({
      stageId: stage.id,
      code: entry.code,
      label,
      replace: replaces,
      votes,
    });

    close();

    if (!result) {
      toast.error(t('failed'));

      return;
    }

    playHaptic({ id: 'selection' });
    toastWithAction({
      message: result.replacement
        ? t('doneReplaced', {
            label,
            country: entry.name,
            stage: stage.name,
            replacement: result.replacement.name,
          })
        : t('done', { label, country: entry.name, stage: stage.name }),
      action: t('undo'),
      doneLabel: t('undone'),
      onAction: () => {
        if (!result.undo()) throw new Error('changed since');
        playHaptic({ id: 'undo' });
      },
    });
  };

  return (
    <Dialog
      isOpen
      onClose={close}
      overlayClassName="!z-[1110]"
      title={t('title')}
      text={board.stages.length > 0 ? t('summary') : t('nothing')}
      action={{
        label: t(
          label === 'disqualified' ? 'confirmDisqualify' : 'confirmWithdraw',
        ),
        onClick: confirm,
        disabled: !canConfirm,
      }}
    >
      {board.stages.length > 0 && (
        <div className="flex flex-col gap-4">
          <CustomSelect
            label={t('entryCaption')}
            options={options}
            groups={groups}
            value={picked}
            onChange={(value) => {
              setPicked(value);
              setReplace(true);
            }}
            id={`${ids}-entry`}
            getImageClassName={flagClassName}
          />

          {stage && entry && (
            <>
              <fieldset>
                <legend className="mb-2 text-[14px] font-extrabold">
                  {t('placeLegend', { stage: stage.name })}
                </legend>
                <div className="flex flex-col gap-2">
                  {nextInLine ? (
                    <ChoiceRow
                      type="radio"
                      name={`${ids}-place`}
                      checked={replaces}
                      onChange={() => {
                        playHaptic({ id: 'selection' });
                        setReplace(true);
                      }}
                      title={t('nextInLine', {
                        country: nextInLine.country.name,
                      })}
                      hint={t('nextInLineHint', {
                        place: nextInLine.place,
                        stage: nextInLine.from.name,
                      })}
                    />
                  ) : (
                    <p className="px-1 text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty">
                      {qualifiedFrom
                        ? t('noOneLeft', { stage: qualifiedFrom.name })
                        : t('notFromAStage', { stage: stage.name })}
                    </p>
                  )}
                  <ChoiceRow
                    type="radio"
                    name={`${ids}-place`}
                    checked={!replaces}
                    disabled={!canLeaveEmpty}
                    onChange={() => {
                      playHaptic({ id: 'selection' });
                      setReplace(false);
                    }}
                    title={t('leaveEmpty')}
                    hint={
                      canLeaveEmpty
                        ? t('leaveEmptyHint', {
                            count: stage.countries.length - 1,
                            stage: stage.name,
                          })
                        : t('leaveEmptyTooFew')
                    }
                  />
                </div>
              </fieldset>

              <div className="flex flex-col gap-2">
                <p
                  id={`${ids}-label`}
                  className="text-[14px] font-extrabold leading-[1.3]"
                >
                  {t('shownAs')}
                </p>
                <Segmented
                  size="lg"
                  equal
                  ariaLabel={t('shownAs')}
                  value={label}
                  onChange={setLabel}
                  options={[
                    { value: 'withdrawn', label: t('withdrawn') },
                    { value: 'disqualified', label: t('disqualified') },
                  ]}
                />
              </div>

              <ChoiceRow
                type="checkbox"
                checked={votes}
                onChange={() => {
                  playHaptic({ id: 'toggle', on: !votes });
                  setVotes((on) => !on);
                }}
                title={t('stillVotes', { country: entry.name })}
                hint={t('stillVotesHint', { stage: stage.name })}
              />
            </>
          )}
        </div>
      )}
    </Dialog>
  );
};

export default WithdrawEntryModal;
