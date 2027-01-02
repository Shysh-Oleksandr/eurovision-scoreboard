import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen } from '@testing-library/react';

import en from '../../../messages/en.json';

import VotingButtons from './VotingButtons';

import { useSimViewStore } from '@/components/simulation/columnLayout/simViewStore';
import { useGeneralStore } from '@/state/generalStore';
import { useScoreboardStore } from '@/state/scoreboardStore';

/*
 * The classic layout's buttons and Space (docs/keyboard-shortcuts.md): Space
 * repeats the jury scope picked last, whichever layout it was picked in.
 */
describe('Vote randomly (classic layout)', () => {
  beforeEach(() => {
    useSimViewStore.setState({ quickRandom: 'next' });
    useGeneralStore.getState().setSettings({ juryPointsReveal: 'individual' });
    useScoreboardStore.setState({
      eventStages: [{ id: 'GF', isJuryVoting: true } as never],
      currentStageId: 'GF',
      giveRandomJuryPoints: vi.fn(),
    });
  });

  it("makes the whole vote Space's scope", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <VotingButtons />
      </NextIntlClientProvider>,
    );
    fireEvent.click(
      screen.getByRole('button', { name: en.simulation.voteRandomly }),
    );

    expect(
      useScoreboardStore.getState().giveRandomJuryPoints,
    ).toHaveBeenCalledOnce();
    expect(useSimViewStore.getState().quickRandom).toBe('voter');
  });
});
