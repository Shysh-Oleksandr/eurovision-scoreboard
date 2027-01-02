import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import Modal from './Modal';

vi.mock('@/components/effects/snow/ModalSnowCap', () => ({
  ModalSnowCap: () => null,
}));
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }));
// Plain React has no Activity (docs/event-setup-hub-and-design-tokens.md §6):
// this one only says what the tree would be.
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  const Activity = ({
    mode,
    children,
  }: {
    mode?: string;
    children?: React.ReactNode;
  }) =>
    react.createElement(
      react.Fragment,
      null,
      react.createElement('i', { 'data-testid': 'tree', 'data-mode': mode }),
      children,
    );

  return { ...react, Activity };
});

Element.prototype.getClientRects = () => [{}] as unknown as DOMRectList;
window.matchMedia ??= (() => ({ matches: false })) as never;

let setOuter: (open: boolean) => void;
let setInner: (open: boolean) => void;

const Screens = ({ innerAtFirst = false }) => {
  const [outer, updateOuter] = useState(true);
  const [inner, updateInner] = useState(innerAtFirst);

  setOuter = updateOuter;
  setInner = updateInner;

  return (
    <Modal isOpen={outer} onClose={() => updateOuter(false)} keepMounted>
      <h2>Setup</h2>
      <Modal isOpen={inner} onClose={() => updateInner(false)}>
        <h2>Event</h2>
      </Modal>
    </Modal>
  );
};

const settle = () => act(() => vi.runAllTimers());
const set = (change: () => void) => {
  act(change);
  settle();
};
const escape = () => {
  fireEvent.keyDown(document.body, { key: 'Escape' });
  settle();
};
const setupTree = () => screen.getByTestId('tree').dataset.mode;
const isShown = (name: string) =>
  screen.queryByText(name)?.closest<HTMLElement>('[role="dialog"]')?.dataset
    .shown === 'true';

describe('a modal opened from inside a kept one', () => {
  vi.useFakeTimers();
  afterEach(cleanup);

  it('keeps the outer tree alive until it is closed itself', () => {
    render(<Screens />);
    settle();
    set(() => setInner(true));
    set(() => setOuter(false));

    expect(isShown('Setup')).toBe(false);
    expect(isShown('Event')).toBe(true);
    expect(setupTree()).toBe('visible');

    escape();
    expect(screen.queryByText('Event')).toBeNull();
    expect(setupTree()).toBe('hidden');
  });

  it('gets Esc first when both open at once', () => {
    render(<Screens innerAtFirst />);
    settle();
    expect(isShown('Event')).toBe(true);

    escape();
    expect(isShown('Event')).toBe(false);
    expect(isShown('Setup')).toBe(true);

    escape();
    expect(isShown('Setup')).toBe(false);
    expect(setupTree()).toBe('hidden');
  });
});
