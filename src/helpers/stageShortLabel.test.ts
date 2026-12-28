import { describe, expect, it } from 'vitest';

import { getStageShortLabel } from './stageShortLabel';

describe('getStageShortLabel', () => {
  it.each([
    ['Quarter-Final 1', 'QF1'],
    ['Semi-Final 2', 'SF2'],
    ['Semi-final', 'SF'],
    ['Grand Final', 'GF'],
    ['Final', 'F'],
    ['Heat 12', 'H12'],
    ['Second Chance', 'SC'],
    ['Semi-Final II', 'SFII'],
    ['Semi A', 'SA'],
    // One word in other languages.
    ['Semifinal 1', 'SF1'],
    ['Halbfinale 2', 'HF2'],
    ['Demi-finale 1', 'DF1'],
    ['Półfinał 1', 'PF1'],
    ['Півфінал 2', 'ПФ2'],
    ['Ημιτελικός 1', 'ΗΤ1'],
    ['The Very Last Chance Round 2', 'TVL2'],
    ['🎤', ''],
  ])('%s is %s', (name, label) => {
    expect(getStageShortLabel(name)).toBe(label);
  });
});
