'use client';
import { useTranslations } from 'next-intl';
import React, { useId } from 'react';

import type { TriviaEntry } from '../triviaIndex';
import { useTriviaStore } from '../triviaStore';

import TriviaRow from './TriviaRow';

import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';

interface StillFitsDialogProps {
  entries: readonly TriviaEntry[];
  onGuess: (entry: TriviaEntry) => void;
}

/**
 * The entries every open clue still allows (`stillFits`): the level's pool
 * by decade and region, year and country. Board rows with the song, never a
 * place or points; tapping one guesses it.
 */
const StillFitsDialog: React.FC<StillFitsDialogProps> = ({
  entries,
  onGuess,
}) => {
  const t = useTranslations('trivia');
  const titleId = useId();
  const open = useTriviaStore((s) => s.fitsOpen);
  const setOpen = useTriviaStore((s) => s.setFitsOpen);
  const close = () => setOpen(false);

  return (
    <Modal
      isOpen={open}
      onClose={close}
      ariaLabelledBy={titleId}
      containerClassName="dp-dialog !w-[min(calc(100%-1.5rem),480px)] !mx-0 !rounded-2xl"
      contentClassName="dp-flat !px-4 !pt-[18px] !pb-3 2cols:!px-[22px] 2cols:!pt-[22px] 2cols:!pb-4"
      overlayClassName="!z-[1110]"
      unstyledSurface
      withBlur
      bottomContent={
        <div className="flex border-t border-[var(--hair)] px-3.5 pb-[calc(10px+var(--modal-safe-bottom,0px))] pt-2.5 2cols:px-5">
          <Button
            variant="ghost"
            size="lg"
            className="w-full normal-case"
            onClick={close}
          >
            {t('close')}
          </Button>
        </div>
      }
    >
      <div className="text-white">
        <h2
          id={titleId}
          className="m-0 text-[19px] font-extrabold tracking-[-.02em]"
        >
          {t('fits.button', { count: entries.length })}
        </h2>
        <p className="mt-1 text-[13px] font-semibold leading-[1.45] text-white/70">
          {t('fits.note')}
        </p>
        <ul className="mt-3 flex max-h-[min(420px,55dvh)] flex-col gap-0.5 overflow-y-auto overscroll-contain narrow-scrollbar">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => {
                  close();
                  onGuess(entry);
                }}
                className="flex w-full flex-col gap-[3px] rounded-[10px] px-1.5 pb-[7px] pt-1.5 text-left hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                <TriviaRow
                  code={entry.code}
                  cap={entry.year}
                  className="!h-8"
                />
                <span className="truncate pl-3 text-[12px] font-semibold text-white/60">
                  {entry.artist}, {entry.song}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
};

export default StillFitsDialog;
