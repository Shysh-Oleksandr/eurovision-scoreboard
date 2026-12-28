'use client';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useRef, useState } from 'react';

import LogoField from './LogoField';
import { copyOfLogo, type LogoValue } from './model';
import { toDraftLogo } from './saveLogo';

import Modal from '@/components/common/Modal/Modal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
import { useSeasonStore } from '@/seasons/seasonStore';
import { useGeneralStore } from '@/state/generalStore';
import { getChainDefaults } from '@/state/nextYearStore';
import { useAuthStore } from '@/state/useAuthStore';

interface LogoDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * The logo of a contest that isn't saved yet, or is someone else's: it
 * stays on this device and shows on the scoreboard right away, signed in or
 * not; saving the contest uploads it. Saved contests have the same field in
 * Edit details. Mounted per open.
 */
const LogoDialog: React.FC<LogoDialogProps> = ({ isOpen, onClose }) => {
  const t = useTranslations();
  const ids = useId();
  const user = useAuthStore((state) => state.user);
  const inSeason = useSeasonStore((state) => !!state.season);
  const settings = useGeneralStore((state) => state.settings);
  const [setup] = useState(() => {
    const state = useGeneralStore.getState();
    const theirs = copyOfLogo(state.activeContest);

    return {
      contest: state.activeContest,
      theirs,
      start: (state.draftLogo ?? theirs) as LogoValue | null,
      lastYear: state.activeContest
        ? null
        : getChainDefaults(state.settings)?.lastLogo ?? null,
    };
  });
  const [value, setValue] = useState(setup.start);
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  // A season keeps its contests on the account: one that isn't there yet
  // can't have a logo (docs/contest-logo.md §4).
  const locked = !inSeason
    ? null
    : user
    ? t('offline.needsConnection')
    : t('seasons.details.logoSignIn');

  useEffect(() => {
    if (!isOpen) return undefined;
    const returnTo = document.activeElement as HTMLElement | null;
    const timeout = window.setTimeout(
      () => dialogRef.current?.focus({ preventScroll: true }),
      60,
    );

    return () => {
      window.clearTimeout(timeout);
      if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
    };
  }, [isOpen]);

  // Esc closes on the website (Android back goes through the Modal).
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const done = async () => {
    if (busy) return;
    if (value !== setup.start && !locked) {
      const draft =
        value && value.kind !== 'saved' && value !== setup.theirs
          ? await toDraftLogo(value)
          : null;

      useGeneralStore.getState().setDraftLogo(draft);
    }
    onClose();
  };

  const titleId = `${ids}-title`;
  const summaryId = `${ids}-summary`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ref={dialogRef}
      ariaLabelledBy={titleId}
      ariaDescribedBy={summaryId}
      containerClassName="dp-dialog !w-[min(calc(100%-1.5rem),480px)] !mx-0 !rounded-2xl"
      contentClassName="!px-4 !pt-[18px] !pb-4 2cols:!px-[22px] 2cols:!pt-[22px] 2cols:!pb-5"
      overlayClassName="!z-[1002]"
      unstyledSurface
      withBlur
      bottomContent={
        <ModalBottomContent
          onClose={onClose}
          onSave={() => void done()}
          saveButtonDisabled={busy || !!locked}
          saveButtonText={t('common.done')}
          className="border-t border-[var(--hair)]"
        />
      }
    >
      <div className="text-white">
        <h2
          id={titleId}
          className="m-0 text-[19px] font-extrabold leading-[1.25] tracking-[-.02em] text-balance"
        >
          {t('contestLogo.title')}
        </h2>
        <p
          id={summaryId}
          className="mb-4 mt-1.5 text-[13px] font-semibold leading-[1.45] text-white/75 text-pretty"
        >
          {setup.contest
            ? t('contestLogo.dialogHintOther')
            : t('contestLogo.dialogHint')}
        </p>
        <LogoField
          value={value}
          onChange={(next) =>
            // Without a logo of their own, theirs is back.
            setValue(next ?? setup.theirs)
          }
          contestLabel={`${settings.contestName} ${settings.contestYear}`.trim()}
          hostCode={settings.hostingCountryCode}
          lastYear={setup.lastYear}
          locked={locked}
          canRemove={value !== setup.theirs}
          onBusyChange={setBusy}
        />
      </div>
    </Modal>
  );
};

export default LogoDialog;
