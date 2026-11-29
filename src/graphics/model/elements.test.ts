import { describe, expect, it } from 'vitest';

import { createElement } from '../editor/elementFactory';

import { Design, DesignElement } from './design';
import {
  collectScoreboards,
  countDesignDataReaders,
  usesStageData,
} from './elements';

const canvas = { width: 1200, height: 630 } as Design['canvas'];
const board = (own?: boolean): DesignElement => {
  const el = createElement('scoreboard', canvas);

  return own && el.type === 'scoreboard'
    ? { ...el, data: { source: 'manual', rows: [] } }
    : el;
};

describe('design data readers', () => {
  it('counts scoreboards without rows of their own', () => {
    const elements = [board(), board(true), board()];

    expect(countDesignDataReaders(elements)).toBe(2);
    expect(collectScoreboards(elements)).toHaveLength(3);
    expect(usesStageData(elements)).toBe(true);
  });

  it('needs no stage when every scoreboard has its own rows', () => {
    const elements = [board(true), board(true)];

    expect(countDesignDataReaders(elements)).toBe(0);
    expect(usesStageData(elements)).toBe(false);
  });
});
