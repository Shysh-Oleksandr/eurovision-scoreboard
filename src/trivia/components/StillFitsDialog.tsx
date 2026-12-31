'use client';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { TriviaEntry } from '../triviaIndex';
import { useTriviaStore } from '../triviaStore';

import TriviaRow from './TriviaRow';

import Dialog from '@/components/common/Modal/Dialog';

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
  const open = useTriviaStore((s) => s.fitsOpen);
  const setOpen = useTriviaStore((s) => s.setFitsOpen);
  const close = () => setOpen(false);

  return (
    <Dialog
      isOpen={open}
      onClose={close}
      overlayClassName="!z-[1110]"
      title={t('fits.button', { count: entries.length })}
      text={t('fits.note')}
    >
      <ul className="flex flex-col gap-0.5">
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
              <TriviaRow code={entry.code} cap={entry.year} className="!h-8" />
              <span className="truncate pl-3 text-[12px] font-semibold text-white/60">
                {entry.artist}, {entry.song}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
};

export default StillFitsDialog;
