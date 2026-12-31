import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { type ConfirmationOptions, useConfirmation } from './useConfirmation';

import { useConfirmationStore } from '@/state/confirmationStore';

const ask = (options: Partial<ConfirmationOptions>) => {
  const onConfirm = vi.fn();
  const { result } = renderHook(() => useConfirmation());

  act(() => {
    result.current.confirm({
      key: 'k',
      title: 'Sure?',
      confirmText: 'Do it',
      onConfirm,
      ...options,
    });
  });

  return { result, onConfirm };
};

describe('useConfirmation', () => {
  beforeEach(() => {
    useConfirmationStore.getState().resetAllConfirmations();
    renderHook(() => useConfirmation()).result.current.closeModal();
  });

  it("doesn't ask again once told not to", () => {
    const first = ask({});

    act(() => first.result.current.handleConfirm(true));
    expect(first.onConfirm).toHaveBeenCalledOnce();

    const second = ask({});

    expect(second.result.current.currentConfirmation).toBeNull();
    expect(second.onConfirm).toHaveBeenCalledOnce();
  });

  it.each([{ type: 'danger' as const }, { alwaysAsk: true }])(
    'always asks with %o, an old "don\'t ask again" included',
    (options) => {
      useConfirmationStore.getState().setDontShowAgain('k', true);
      const { result, onConfirm } = ask(options);

      expect(result.current.currentConfirmation).not.toBeNull();
      expect(onConfirm).not.toHaveBeenCalled();
    },
  );

  it('asks only the first time with `once`', () => {
    const first = ask({ once: true });

    expect(first.result.current.currentConfirmation).not.toBeNull();
    act(() => first.result.current.handleConfirm(false));

    expect(ask({ once: true }).onConfirm).toHaveBeenCalledOnce();
  });
});
