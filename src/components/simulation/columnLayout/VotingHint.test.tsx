import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { act, cleanup, render, screen } from '@testing-library/react';

import messages from '../../../../messages/en.json';

import type { VoterInfo } from './useVoterInfo';
import { VotingHint } from './VotingColumn';

import { useResultsStore } from '@/resultsSoFar/store';

/* The phone sheet's height is the board's space: a hint that came and went
 * with every list had the board fitted again (production-errors ticket 13). */

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

const voter = { phase: 'jury', points: 12 } as VoterInfo;
const show = (keepsLine: boolean) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <VotingHint voter={voter} keepsLine={keepsLine} />
    </NextIntlClientProvider>,
  );
const openResults = (open: boolean) =>
  act(() => useResultsStore.setState({ open: open ? ({} as never) : null }));

afterEach(() => {
  cleanup();
  openResults(false);
});

describe('VotingHint', () => {
  it('keeps its line in the sheet while a screen is up', () => {
    const { container } = show(true);

    expect(container.querySelector('p')!.className).not.toContain('invisible');
    openResults(true);
    expect(container.querySelector('p')!.className).toContain('invisible');
    openResults(false);
    expect(container.querySelector('p')!.className).not.toContain('invisible');
  });

  it('leaves the column, which has the room', () => {
    show(false);
    openResults(true);
    expect(screen.queryByText(/./)).toBeNull();
  });
});
