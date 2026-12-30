import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import messages from '../../../../messages/en.json';

import SetupFooter from './SetupFooter';

import { useGeneralStore } from '@/state/generalStore';

/* Start and its arrow (docs/first-visit.md §3). */

const { screenSize } = vi.hoisted(() => ({ screenSize: { isWide: false } }));

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: () => screenSize.isWide,
}));

const onStart = vi.fn();
const onSetUpFirstStage = vi.fn();
const onNextYear = vi.fn();

const show = (props: Partial<React.ComponentProps<typeof SetupFooter>> = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <SetupFooter
        canClose
        closeLabel="Close"
        onClose={() => {}}
        onStart={onStart}
        firstStageName="Semi-Final 1"
        onSetUpFirstStage={onSetUpFirstStage}
        {...props}
      />
    </NextIntlClientProvider>,
  );

const arrow = () => screen.queryByRole('button', { name: 'More options' });
const menuItems = () => {
  fireEvent.click(arrow()!);

  return screen.getAllByRole('menuitem');
};

const setShowStageSetup = (showStageSetup: boolean) =>
  useGeneralStore.setState((state) => ({
    settings: { ...state.settings, showStageSetup },
  }));

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}

      unobserve() {}

      disconnect() {}
    },
  );
  screenSize.isWide = false;
  setShowStageSetup(false);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('SetupFooter', () => {
  it('starts on Start and sets the first stage up from the arrow', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(onStart).toHaveBeenCalledOnce();
    expect(onSetUpFirstStage).not.toHaveBeenCalled();

    const [item, ...others] = menuItems();

    expect(others).toHaveLength(0);
    expect(item.textContent).toContain('Set up Semi-Final 1 first');
    fireEvent.click(item);
    expect(onSetUpFirstStage).toHaveBeenCalledOnce();
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('puts Next year in the menu on a phone, beside Start when wide', () => {
    show({ onNextYear });
    expect(screen.queryByRole('button', { name: 'Next year' })).toBeNull();

    const items = menuItems();

    expect(items).toHaveLength(2);
    fireEvent.click(items[1]);
    expect(onNextYear).toHaveBeenCalledOnce();
    cleanup();

    screenSize.isWide = true;
    show({ onNextYear });
    expect(screen.getByRole('button', { name: 'Next year' })).toBeTruthy();
    expect(menuItems()).toHaveLength(1);
  });

  it('has no arrow when Start opens the stage setup anyway', () => {
    setShowStageSetup(true);
    show();
    expect(arrow()).toBeNull();
  });

  it('has no arrow on Go to the draw', () => {
    show({ waitingCount: 5, onOpenDraw: () => {} });
    expect(arrow()).toBeNull();
  });
});
