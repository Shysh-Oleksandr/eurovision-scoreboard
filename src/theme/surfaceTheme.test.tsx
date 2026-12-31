import { NextIntlClientProvider } from 'next-intl';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import en from '../../messages/en.json';

import CaptionSelect from '@/components/common/CaptionSelect';
import { ConfirmationProvider } from '@/components/common/ConfirmationProvider';
import Modal from '@/components/common/Modal/Modal';
import { useConfirmation } from '@/hooks/useConfirmation';

/*
 * What a modal with its own theme opens is portaled to <body>, outside the
 * modal's `data-theme`: it has to carry the theme itself.
 */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));
vi.mock('@/components/effects/snow/ModalSnowCap', () => ({
  ModalSnowCap: () => null,
}));
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));

const Content = () => {
  const { confirm } = useConfirmation();

  return (
    <>
      <CaptionSelect
        caption="Year"
        value="a"
        options={[{ value: 'a', label: 'Any year' }]}
        onChange={() => {}}
      />
      <button
        onClick={() =>
          confirm({
            key: 'k',
            title: 'Delete it?',
            confirmText: 'Delete for good',
            onConfirm: () => {},
          })
        }
      >
        Delete
      </button>
      <Modal isOpen>
        <p>Nested</p>
      </Modal>
    </>
  );
};

const open = (dataTheme?: string) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ConfirmationProvider>
        <Modal isOpen dataTheme={dataTheme}>
          <Content />
        </Modal>
      </ConfirmationProvider>
    </NextIntlClientProvider>,
  );

const themeOf = (element: HTMLElement) =>
  element.closest('[data-theme]')?.getAttribute('data-theme') ?? null;

afterEach(cleanup);

describe.each([
  ['a modal with its own theme', 'custom-preview'],
  ['a modal in the app’s theme', undefined],
])('%s', (_, dataTheme) => {
  const expected = dataTheme ?? null;

  it('gives it to menus, nested modals and confirmations', () => {
    open(dataTheme);

    fireEvent.click(screen.getByRole('button', { name: /Year/ }));
    expect(themeOf(screen.getByRole('menu'))).toBe(expected);
    expect(themeOf(screen.getByText('Nested'))).toBe(expected);

    fireEvent.click(screen.getByText('Delete'));
    expect(themeOf(screen.getByText('Delete it?'))).toBe(expected);
  });
});
