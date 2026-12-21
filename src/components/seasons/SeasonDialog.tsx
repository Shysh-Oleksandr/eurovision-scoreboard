'use client';

import React, { useId } from 'react';

import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';

/**
 * The load dialog's frame (`dp-dialog`, 480px) for the season's small
 * dialogs: a title, one line under it, the body, then a quiet action and the
 * one filled button.
 */
interface SeasonDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
  quiet?: { label: string; onClick: () => void; danger?: boolean };
  cta: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    isLoading?: boolean;
    danger?: boolean;
  };
  /** A line under the body (an error). */
  footnote?: React.ReactNode;
}

const SeasonDialog: React.FC<SeasonDialogProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  quiet,
  cta,
  footnote,
}) => {
  const titleId = useId();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      containerClassName="dp-dialog !w-[min(calc(100%-1.5rem),480px)] !mx-0 !rounded-2xl"
      contentClassName="dp-flat !px-4 !pt-[18px] !pb-3 2cols:!px-[22px] 2cols:!pt-[22px] 2cols:!pb-4"
      overlayClassName="!z-[1110]"
      unstyledSurface
      withBlur
      bottomContent={
        <div className="flex items-center justify-end gap-2.5 border-t border-[var(--hair)] px-3.5 pt-[10px] pb-[calc(10px+var(--modal-safe-bottom,0px))] 2cols:px-5">
          {quiet && (
            <Button
              variant="surface"
              size="lg"
              className={`dp-act--quiet px-[18px] ${
                quiet.danger ? 'dp-act--danger' : ''
              }`}
              onClick={quiet.onClick}
            >
              {quiet.label}
            </Button>
          )}
          <Button
            variant="cta"
            size="lg"
            className={`flex-1 min-w-0 justify-center !uppercase !font-bold ${
              quiet ? '2cols:flex-none 2cols:px-6' : ''
            }`}
            onClick={cta.onClick}
            disabled={cta.disabled || cta.isLoading}
            isLoading={cta.isLoading}
          >
            {cta.label}
          </Button>
        </div>
      }
    >
      <div className="text-white">
        <h2
          id={titleId}
          className="m-0 text-[19px] font-extrabold tracking-[-.02em] leading-[1.25] text-balance"
        >
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-[13px] font-semibold leading-[1.45] text-white/75">
            {subtitle}
          </p>
        )}
        {children && <div className="mt-3.5">{children}</div>}
        {footnote && (
          <p className="mt-3 text-[12.5px] font-semibold text-white/75">
            {footnote}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default SeasonDialog;
