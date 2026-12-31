import { NextIntlClientProvider } from 'next-intl';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import en from '../../../../messages/en.json';
import AnchoredMenu from '../AnchoredMenu';
import { TextField } from '../Field';

import Dialog, { type DialogProps } from './Dialog';

vi.mock('@/components/effects/snow/ModalSnowCap', () => ({
  ModalSnowCap: () => null,
}));
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));

// jsdom has no layout: everything counts as shown.
Element.prototype.getClientRects = () => [{}] as unknown as DOMRectList;
window.matchMedia ??= (() => ({ matches: false })) as never;

const show = (props: Partial<DialogProps>, children?: React.ReactNode) => {
  const onClose = vi.fn();

  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <button type="button">Page</button>
      <Dialog isOpen onClose={onClose} title="End this show?" {...props}>
        {children}
      </Dialog>
    </NextIntlClientProvider>,
  );
  act(() => vi.runAllTimers());

  return onClose;
};

const escape = () =>
  fireEvent.keyDown(document.activeElement ?? document.body, {
    key: 'Escape',
  });

describe('Dialog', () => {
  vi.useFakeTimers();
  afterEach(cleanup);

  it('is a dialog named by its title, with the focus inside', () => {
    show({ action: { label: 'End the show', onClick: vi.fn() } });
    const dialog = screen.getByRole('dialog', { name: 'End this show?' });

    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('closes on Esc', () => {
    const onClose = show({});

    escape();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('Tab goes round inside', () => {
    show({ action: { label: 'End the show', onClick: vi.fn() } });
    const main = screen.getByText('End the show').closest('button')!;

    main.focus();
    fireEvent.keyDown(main, { key: 'Tab' });
    expect(document.activeElement).toBe(
      screen.getByText('Cancel').closest('button'),
    );
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(main);
  });

  it('Enter in a field presses the main button, unless it deletes', () => {
    const onClick = vi.fn();
    const field = <TextField label="Name" value="A" onValue={() => {}} />;

    show({ action: { label: 'Save', onClick } }, field);
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter' });
    expect(onClick).toHaveBeenCalledOnce();
    cleanup();

    show({ action: { label: 'Delete', onClick, tone: 'danger' } }, field);
    fireEvent.keyDown(screen.getByLabelText('Name'), { key: 'Enter' });
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('Esc closes a menu inside it first, then the dialog', () => {
    const Menu = () => {
      const [open, setOpen] = useState(false);
      const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

      return (
        <>
          <button ref={setAnchor} type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <AnchoredMenu
            open={open}
            anchor={anchor}
            onClose={() => setOpen(false)}
            items={[{ label: 'Item' }]}
          />
        </>
      );
    };
    const onClose = show({}, <Menu />);

    fireEvent.click(screen.getByText('Open'));
    expect(screen.queryByRole('menu')).not.toBeNull();

    escape();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    escape();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('gives the focus back when it closes', () => {
    const Page = () => {
      const [open, setOpen] = useState(false);

      return (
        <NextIntlClientProvider locale="en" messages={en}>
          <button type="button" onClick={() => setOpen(true)}>
            Ask
          </button>
          <Dialog isOpen={open} onClose={() => setOpen(false)} title="Sure?" />
        </NextIntlClientProvider>
      );
    };

    render(<Page />);
    const ask = screen.getByText('Ask');

    ask.focus();
    fireEvent.click(ask);
    act(() => vi.runAllTimers());
    expect(document.activeElement).not.toBe(ask);
    escape();
    act(() => vi.runAllTimers());
    expect(document.activeElement).toBe(ask);
  });
});
