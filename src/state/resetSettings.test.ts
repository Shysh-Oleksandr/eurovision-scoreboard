import { beforeEach, describe, expect, it } from 'vitest';

import { useConfirmationStore } from './confirmationStore';
import { useCountriesStore } from './countriesStore';
import {
  DEFAULT_POINTS_SYSTEM,
  DEFAULT_SETTINGS,
  useGeneralStore,
} from './generalStore';
import { resetSettings } from './resetSettings';

import type { Contest } from '@/types/contest';

const contest = { _id: 'c1', name: 'My song contest' } as unknown as Contest;

describe('resetSettings', () => {
  beforeEach(() => {
    localStorage.clear();
    useGeneralStore.setState({
      activeContest: contest,
      settings: {
        ...DEFAULT_SETTINGS,
        contestName: 'My song contest',
        contestYear: '2031',
        hostingCountryCode: 'NO',
        enableJuryScaleReveal: true,
        winnerConfettiAmount: 9,
        randomnessLevel: 12,
        defaultEntryOverrides: { MK: { name: 'F.Y.R. Macedonia' } },
        calendarPinned: ['e1'],
        diaspora: {
          ...DEFAULT_SETTINGS.diaspora,
          strength: 5,
          customGroups: [
            { id: 'g1', name: 'Mine', members: ['NO', 'SE'] },
          ] as never,
        },
      },
      settingsPointsSystem: [{ value: 5, showDouzePoints: false, id: 0 }],
      pointsSystem: [{ value: 5, showDouzePoints: false, id: 0 }],
    });
  });

  it('puts back settings, points and turned-off questions', () => {
    useConfirmationStore.getState().setDontShowAgain('logout', true);
    resetSettings();

    const { settings, settingsPointsSystem } = useGeneralStore.getState();

    expect(settings.enableJuryScaleReveal).toBe(false);
    expect(settings.winnerConfettiAmount).toBe(5);
    expect(settings.randomnessLevel).toBe(50);
    expect(settings.diaspora.strength).toBe(60);
    expect(settingsPointsSystem).toEqual(DEFAULT_POINTS_SYSTEM);
    expect(useConfirmationStore.getState().preferences).toEqual({});
  });

  it('puts back every country’s odds', () => {
    useCountriesStore.setState({
      countryOdds: { SE: { juryOdds: 1, televoteOdds: 1 } },
    });
    resetSettings();
    expect(useCountriesStore.getState().countryOdds.SE.juryOdds).not.toBe(1);
  });

  it('keeps the open contest, the show’s points and what the fan made', () => {
    localStorage.setItem('trivia-storage', 'kept');
    localStorage.setItem('voting-presets-storage', 'kept');
    resetSettings();

    const { settings, activeContest, pointsSystem } =
      useGeneralStore.getState();

    expect(activeContest).toBe(contest);
    expect(settings.contestName).toBe('My song contest');
    expect(settings.contestYear).toBe('2031');
    expect(settings.hostingCountryCode).toBe('NO');
    expect(settings.defaultEntryOverrides).toEqual({
      MK: { name: 'F.Y.R. Macedonia' },
    });
    expect(settings.calendarPinned).toEqual(['e1']);
    expect(settings.diaspora.customGroups).toHaveLength(1);
    expect(pointsSystem).toHaveLength(1);
    expect(localStorage.getItem('trivia-storage')).toBe('kept');
    expect(localStorage.getItem('voting-presets-storage')).toBe('kept');
  });
});
