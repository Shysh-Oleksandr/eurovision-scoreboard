'use client';
import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import { RowText } from '../rows/SettingsRow';

import {
  assignBinding,
  getBinding,
  getShortcutAction,
  resetBinding,
  SHORTCUT_ACTIONS,
  ShortcutId,
} from '@/shortcuts/actions';
import {
  bindingFromEvent,
  formatBinding,
  isBindable,
} from '@/shortcuts/binding';
import { isApplePlatform } from '@/shortcuts/platform';
import { useGeneralStore } from '@/state/generalStore';

/** i18n keys of the list (the settings model's search reads them too). */
export const SHORTCUT_ACTION_LABEL_KEYS = SHORTCUT_ACTIONS.map(
  (action) => `settings.shortcuts.actions.${action.id}`,
);

interface RecorderProps {
  label: string;
  value: string | null;
  onRecord: (binding: string | null) => void;
}

/**
 * The key of one action as a button: click it, then press the new key.
 * Escape cancels, Backspace or Delete clears it ("Not set"). Listens on the
 * window in the capture phase, so neither the modal (Escape) nor the
 * shortcuts themselves see the keys while it records.
 */
const KeyRecorder = ({ label, value, onRecord }: RecorderProps) => {
  const t = useTranslations('settings.shortcuts');
  const [recording, setRecording] = useState(false);
  const onRecordRef = useRef(onRecord);

  onRecordRef.current = onRecord;

  useEffect(() => {
    if (!recording) return undefined;

    const stop = () => setRecording(false);
    const swallow = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        // Focus moves on; the key stays as it was.
        stop();

        return;
      }

      swallow(event);

      if (event.key === 'Escape') {
        stop();

        return;
      }

      if (event.key === 'Backspace' || event.key === 'Delete') {
        onRecordRef.current(null);
        stop();

        return;
      }

      const binding = bindingFromEvent(event, isApplePlatform());

      // A bare modifier: wait for the key that goes with it.
      if (!isBindable(binding)) return;

      onRecordRef.current(binding);
      stop();
    };

    // Space or Enter would press the focused recorder again on release.
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', swallow, true);

    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      // Let this press's own keyup pass first.
      window.setTimeout(
        () => window.removeEventListener('keyup', swallow, true),
        0,
      );
    };
  }, [recording]);

  return (
    <button
      type="button"
      aria-label={`${label}: ${value ?? t('notSet')}`}
      aria-pressed={recording}
      onClick={() => setRecording((on) => !on)}
      onBlur={() => setRecording(false)}
      className={`dp-set-key ${value ? '' : 'is-empty'}`}
    >
      {recording ? t('pressKey') : value ?? t('notSet')}
    </button>
  );
};

/**
 * Settings → Keyboard shortcuts: every action with its key. A key already
 * in use moves to the action it's given to; the one that lost it says so.
 * Only changes are stored (`settings.keyboardShortcuts`).
 */
export const KeyboardShortcutsList = ({ query = '' }: { query?: string }) => {
  const t = useTranslations('settings.shortcuts');
  const overrides = useGeneralStore(
    (state) => state.settings.keyboardShortcuts,
  );
  const setSettings = useGeneralStore((state) => state.setSettings);
  /** Action → the action that took its key, until it gets a new one. */
  const [movedTo, setMovedTo] = useState<
    Partial<Record<ShortcutId, ShortcutId>>
  >({});

  const isApple = isApplePlatform();
  const format = (binding: string | null) =>
    binding ? formatBinding(binding, isApple, t('keys.space')) : null;
  const label = (id: ShortcutId) => t(`actions.${id}`);

  const apply = (id: ShortcutId, result: ReturnType<typeof assignBinding>) => {
    setSettings({ keyboardShortcuts: result.overrides });
    setMovedTo((current) => {
      const next = { ...current };

      delete next[id];
      result.displaced.forEach((other) => {
        next[other] = id;
      });

      return next;
    });
  };

  const q = query.trim().toLowerCase();
  const matching = SHORTCUT_ACTIONS.filter((action) =>
    label(action.id).toLowerCase().includes(q),
  );
  // A search for the list itself ("keys") shows every row.
  const rows = q && matching.length > 0 ? matching : SHORTCUT_ACTIONS;
  const hasOverrides = Object.keys(overrides ?? {}).length > 0;

  return (
    <>
      <p className="dp-set-note">{t('changeHint')}</p>
      {rows.map(({ id }) => {
        const binding = getBinding(id, overrides);
        const isChanged = overrides?.[id] !== undefined;
        const taker = movedTo[id];
        const resetLabel = t('resetTo', {
          key: format(getShortcutAction(id).defaultBinding) ?? t('notSet'),
        });

        return (
          <div key={id} className="dp-set-line" data-beside="">
            <RowText
              label={label(id)}
              hint={
                taker && binding === null
                  ? t('movedTo', { action: label(taker) })
                  : undefined
              }
              query={query}
            />
            {isChanged && (
              <button
                type="button"
                title={resetLabel}
                aria-label={resetLabel}
                onClick={() => apply(id, resetBinding(overrides, id))}
                className="dp-set-x"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
              </button>
            )}
            <KeyRecorder
              label={label(id)}
              value={format(binding)}
              onRecord={(next) => apply(id, assignBinding(overrides, id, next))}
            />
          </div>
        );
      })}
      {hasOverrides && (
        <button
          type="button"
          onClick={() => {
            setSettings({ keyboardShortcuts: {} });
            setMovedTo({});
          }}
          className="dp-set-fold dp-lib-link"
        >
          {t('resetAll')}
        </button>
      )}
    </>
  );
};
