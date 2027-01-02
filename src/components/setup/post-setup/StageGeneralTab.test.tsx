import { readFileSync } from 'fs';
import path from 'path';

import { NextIntlClientProvider } from 'next-intl';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import StageGeneralTab from './StageGeneralTab';

import { PREDEFINED_SYSTEMS_MAP } from '@/data/data';
import { CombineBy, StageVotingMode } from '@/models';

vi.mock('@/native/haptics', () => ({ playHaptic: vi.fn() }));

const messages = JSON.parse(
  readFileSync(path.join(process.cwd(), 'messages', 'en.json'), 'utf8'),
);
const t = messages.setup.eventStageModal;

const controller = {
  pointsSystem: PREDEFINED_SYSTEMS_MAP.default,
  televotePointsSystem: PREDEFINED_SYSTEMS_MAP.default,
  // Separate jury and televote points, as Settings may hold them.
  splitPointsSystem: true,
  allowMultiplePointsToSameEntry: false,
  setPointsSystem: vi.fn(),
  setTelevotePointsSystem: vi.fn(),
  setSplitPointsSystem: vi.fn(),
  setAllowMultiplePointsToSameEntry: vi.fn(),
};

const renderTab = (
  votingMode: StageVotingMode,
  combineBy: CombineBy = 'ranks',
  onCombineByChange = vi.fn(),
  pick: {
    canPickQualifiers?: boolean;
    pickQualifiers?: boolean;
    globalPickQualifiers?: boolean;
    onPickQualifiersChange?: (v: boolean | undefined) => void;
    televoteByCountry?: boolean;
    globalTelevoteByCountry?: boolean;
    onTelevoteByCountryChange?: (v: boolean | undefined) => void;
  } = {},
) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <StageGeneralTab
        controller={controller}
        pointsOverridden={false}
        onUseSettingsPoints={vi.fn()}
        votingMode={votingMode}
        onVotingModeChange={vi.fn()}
        combineBy={combineBy}
        onCombineByChange={onCombineByChange}
        enablePredefinedVotes={undefined}
        globalEnablePredefinedVotes={false}
        onEnablePredefinedVotesChange={vi.fn()}
        televoteByCountry={pick.televoteByCountry}
        globalTelevoteByCountry={pick.globalTelevoteByCountry ?? false}
        onTelevoteByCountryChange={pick.onTelevoteByCountryChange ?? vi.fn()}
        canPickQualifiers={pick.canPickQualifiers ?? false}
        pickQualifiers={pick.pickQualifiers}
        globalPickQualifiers={pick.globalPickQualifiers ?? false}
        onPickQualifiersChange={pick.onPickQualifiersChange ?? vi.fn()}
      />
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

describe('the televote country by country', () => {
  const { televoteByCountry: label, pickQualifiersOwnOn } =
    messages.setup.stageSetup;
  const toggle = () => screen.queryByRole('button', { name: label });

  it.each([
    [StageVotingMode.JURY_AND_TELEVOTE, true],
    [StageVotingMode.TELEVOTE_ONLY, true],
    [StageVotingMode.JURY_ONLY, false],
    [StageVotingMode.COMBINED, false],
  ])('%s: %s', (mode, isThere) => {
    renderTab(mode);
    expect(!!toggle()).toBe(isThere);
  });

  it('is the stage’s own only where it differs from Settings', () => {
    const onChange = vi.fn();

    renderTab(StageVotingMode.TELEVOTE_ONLY, 'ranks', vi.fn(), {
      onTelevoteByCountryChange: onChange,
    });
    fireEvent.click(toggle()!);
    expect(onChange).toHaveBeenLastCalledWith(true);
    cleanup();

    renderTab(StageVotingMode.TELEVOTE_ONLY, 'ranks', vi.fn(), {
      televoteByCountry: true,
      onTelevoteByCountryChange: onChange,
    });
    expect(toggle()!.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByText(pickQualifiersOwnOn, { exact: false }),
    ).toBeTruthy();
    fireEvent.click(toggle()!);
    expect(onChange).toHaveBeenLastCalledWith(undefined);
  });
});

describe('StageGeneralTab on a combined stage', () => {
  it('asks how votes combine, with the hint of the method picked', () => {
    const onChange = vi.fn();

    renderTab(StageVotingMode.COMBINED, 'points', onChange);

    const select = screen.getByLabelText(t.combineBy) as HTMLSelectElement;

    expect(select.value).toBe('points');
    expect(screen.getByText(t.combineByHint.points)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'ranks' } });
    expect(onChange).toHaveBeenCalledWith('ranks');

    // One points system for both halves: no separate televote points.
    expect(
      screen.queryByText(messages.setup.stageSetup.separatePoints),
    ).toBeNull();
    expect(
      screen.queryByText(messages.setup.stageSetup.televotePoints),
    ).toBeNull();
  });

  it('keeps all of that away from other voting modes', () => {
    renderTab(StageVotingMode.JURY_AND_TELEVOTE);

    expect(screen.queryByLabelText(t.combineBy)).toBeNull();
    expect(
      screen.getByText(messages.setup.stageSetup.separatePoints),
    ).toBeTruthy();
  });
});

describe('StageGeneralTab: Pick the qualifiers', () => {
  const st = messages.setup.stageSetup;

  it('only shows on a stage that sends entries on', () => {
    renderTab(StageVotingMode.JURY_AND_TELEVOTE);

    expect(screen.queryByText(st.pickQualifiers)).toBeNull();
  });

  it("says a lineup's own pick beats Settings, and clears back to them", () => {
    const onChange = vi.fn();

    renderTab(StageVotingMode.TELEVOTE_ONLY, 'ranks', vi.fn(), {
      canPickQualifiers: true,
      pickQualifiers: true,
      globalPickQualifiers: false,
      onPickQualifiersChange: onChange,
    });

    const toggle = screen.getByRole('button', { name: st.pickQualifiers });

    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getByText(`${st.pickQualifiersHint} ${st.pickQualifiersOwnOn}`),
    ).toBeTruthy();

    // Off again equals Settings: the stage follows them.
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('follows Settings until switched', () => {
    const onChange = vi.fn();

    renderTab(StageVotingMode.TELEVOTE_ONLY, 'ranks', vi.fn(), {
      canPickQualifiers: true,
      globalPickQualifiers: false,
      onPickQualifiersChange: onChange,
    });

    expect(
      screen.getByText(
        `${st.pickQualifiersHint} ${st.pickQualifiersFollowsOff}`,
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: st.pickQualifiers }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
