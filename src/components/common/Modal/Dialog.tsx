'use client';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useLayoutEffect, useRef, useState } from 'react';

import Button from '../Button';

import Modal from './Modal';

import type { ShortcutId } from '@/shortcuts/actions';

export interface DialogAction {
  /** What it does ("Send report"), never just Confirm. */
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  isLoading?: boolean;
  /** `danger`: deletes for good. The only red button in the app. */
  tone?: 'danger';
  shortcut?: ShortcutId;
}

export interface DialogProps {
  isOpen: boolean;
  /** Esc, a press outside, Back, Cancel and ×. */
  onClose: () => void;
  onClosed?: () => void;
  title: React.ReactNode;
  /** Under the title: what happens, what is lost. */
  text?: React.ReactNode;
  /** Before the title: a flag or a logo, never an icon in a circle. */
  picture?: React.ReactNode;
  children?: React.ReactNode;
  /** The main button. Without it the dialog has × (a list, a card). */
  action?: DialogAction;
  /**
   * The way back, the quiet button before the main one: Cancel by default.
   * Its own words where Cancel is unclear ("Keep going"), null for none.
   */
  cancel?: Partial<DialogAction> | null;
  /** A second way on, between Cancel and the main button. */
  secondary?: DialogAction;
  /** A quiet action at the far left (Delete in an edit dialog). */
  lead?: DialogAction;
  /** Something else there ("Add another" to tick). */
  footStart?: React.ReactNode;
  /**
   * Phones: as tall as the screen allows, whatever is inside, so switching
   * what it shows doesn't move its buttons (the flag editors).
   */
  tall?: boolean;
  /** × although there's a main button (long forms with no Cancel). */
  hasClose?: boolean;
  /** From 576px; phones get the whole width. */
  width?: number;
  /** From 768px, for a form in two columns. */
  wideWidth?: number;
  /** Focus goes here on close when what opened it is gone by then. */
  returnFocusTo?: () => HTMLElement | null | undefined;
  /** Its layer: above the modal it opens from. */
  overlayClassName?: string;
  dataTheme?: string;
  keepMounted?: boolean;
  /** The body draws to the edges and pads itself. */
  bodyClassName?: string;
}

/**
 * The small dialog (DESIGN.md "Small dialog"): a question, a short form or a
 * short list. A sheet from the bottom on phones. Enter in a field presses the
 * main button. Screens use `FramedModal`.
 */
const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  onClosed,
  title,
  text,
  picture,
  children,
  action,
  cancel,
  secondary,
  lead,
  footStart,
  tall = false,
  hasClose = !action && !cancel,
  width = 480,
  wideWidth,
  returnFocusTo,
  overlayClassName = '!z-[1001]',
  dataTheme,
  keepMounted,
  bodyClassName = '',
}) => {
  const t = useTranslations('common');
  const id = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  // Buttons at the bottom: with only `lead`, × closes.
  const hasFoot = !!(action || cancel || lead);
  const isEmpty = children === undefined || children === null || !children;

  const onKeyDown = (event: React.KeyboardEvent) => {
    const { target } = event;

    if (
      event.key !== 'Enter' ||
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      !(target instanceof HTMLInputElement) ||
      // In React's tree a select's list is in here too, on the page it isn't.
      !event.currentTarget.contains(target) ||
      /^(range|file|button)$/.test(target.type) ||
      !action ||
      action.disabled ||
      action.isLoading ||
      action.tone === 'danger'
    ) {
      return;
    }
    event.preventDefault();
    action.onClick();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      onClosed={onClosed}
      keepMounted={keepMounted}
      openDelay={0}
      variant="dialog"
      containerClassName={tall ? 'is-tall' : ''}
      withBlur
      dataTheme={dataTheme}
      ariaLabelledBy={`${id}-title`}
      ariaDescribedBy={text ? `${id}-text` : undefined}
      overlayClassName={overlayClassName}
      returnFocusTo={returnFocusTo}
      containerStyle={
        {
          '--dialog-w': `${width}px`,
          ...(wideWidth && { '--dialog-w-wide': `${wideWidth}px` }),
        } as React.CSSProperties
      }
      topContent={
        <div className="dp-dialog-head" data-dialog-chrome="">
          {picture}
          <div className="dp-dialog-words">
            <h2 id={`${id}-title`} className="dp-dialog-title">
              {title}
            </h2>
            {text && (
              <p id={`${id}-text`} className="dp-dialog-text">
                {text}
              </p>
            )}
          </div>
          {hasClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              className="dp-dialog-close"
            >
              <X className="size-[22px]" aria-hidden="true" />
            </button>
          )}
        </div>
      }
      bottomContent={
        hasFoot ? (
          <div className="dp-dialog-foot" data-dialog-chrome="">
            {lead && (
              <DialogButton
                action={lead}
                variant="quiet"
                className={`dp-dialog-lead ${
                  lead.tone === 'danger' ? 'dp-act--danger' : ''
                }`}
              />
            )}
            {footStart && <div className="dp-dialog-lead">{footStart}</div>}
            {cancel !== null && (action || cancel) && (
              <DialogButton
                action={{ label: t('cancel'), onClick: onClose, ...cancel }}
                variant="quiet"
              />
            )}
            {secondary && <DialogButton action={secondary} variant="surface" />}
            {action && (
              <DialogButton
                action={action}
                variant={action.tone === 'danger' ? 'danger' : 'cta'}
              />
            )}
          </div>
        ) : undefined
      }
    >
      <DialogBody
        ref={bodyRef}
        isEmpty={isEmpty}
        isLast={!hasFoot}
        className={bodyClassName}
        onKeyDown={onKeyDown}
      >
        {children}
      </DialogBody>
    </Modal>
  );
};

const DialogButton: React.FC<{
  action: DialogAction;
  variant: 'surface' | 'quiet' | 'cta' | 'danger';
  className?: string;
}> = ({ action, variant, className }) => (
  <Button
    variant={variant}
    size="lg"
    className={className}
    onClick={action.onClick}
    Icon={action.icon}
    disabled={action.disabled}
    isLoading={action.isLoading}
    shortcut={action.shortcut}
  >
    {action.label}
  </Button>
);

interface DialogBodyProps {
  ref: React.RefObject<HTMLDivElement | null>;
  isEmpty: boolean;
  isLast: boolean;
  className: string;
  onKeyDown: (event: React.KeyboardEvent) => void;
  children: React.ReactNode;
}

/** The part that scrolls, as tall as the title and the buttons leave it. */
const DialogBody: React.FC<DialogBodyProps> = ({
  ref,
  isEmpty,
  isLast,
  className,
  onKeyDown,
  children,
}) => {
  const [scrolls, setScrolls] = useState(false);

  useLayoutEffect(() => {
    const body = ref.current;
    const box = body?.closest<HTMLElement>('[role="dialog"]');

    if (!body || !box || typeof ResizeObserver === 'undefined') return;

    const chrome = Array.from(
      box.querySelectorAll<HTMLElement>(':scope > [data-dialog-chrome]'),
    );
    const measure = () => {
      const height = chrome.reduce((sum, part) => sum + part.offsetHeight, 0);

      box.style.setProperty('--dialog-chrome', `${height}px`);
      setScrolls(body.scrollHeight > body.clientHeight + 1);
    };
    const observer = new ResizeObserver(measure);

    [...chrome, body, ...Array.from(body.children)].forEach((part) =>
      observer.observe(part),
    );
    measure();

    return () => observer.disconnect();
  }, [ref, isEmpty]);

  return (
    // The handler only listens for Enter in the fields inside.
    <div
      ref={ref}
      className={`dp-dialog-body narrow-scrollbar ${className}`}
      data-empty={isEmpty ? '' : undefined}
      data-last={isLast && !isEmpty ? '' : undefined}
      data-scrolls={scrolls ? '' : undefined}
      onKeyDown={onKeyDown}
    >
      <div>{children}</div>
    </div>
  );
};

export default Dialog;
