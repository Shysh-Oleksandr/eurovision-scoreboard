import { describe, expect, it } from 'vitest';

import { previewBoardRows } from '../preview/previewBoardRows';
import { PREVIEW_POINTS } from '../preview/usePreviewVote';

import type { ColorTarget } from './boardColors';
import { findPart, targetAt } from './pickOnBoard';

/** The preview's board, as far as picking reads it. */
const rows = previewBoardRows('jury', 'UA');
const board = document.createElement('div');

board.innerHTML = `${rows
  .map(
    ({ code, points, lastPoints }) => `<div data-code="${code}">
      <b class="number"></b>
      <div data-douze-anchor="row">
        <i data-douze-anchor="strip"></i>
        <i data-douze-anchor="total">${points}</i>
        <i data-douze-anchor="lastPoints">${lastPoints ?? ''}</i>
      </div>
    </div>`,
  )
  .join('')}<div data-strip><div>${PREVIEW_POINTS.map(
  (value) => `<div>${value}</div>`,
).join('')}</div></div>`;

const find = (target: ColorTarget) =>
  findPart(board, target, rows, {
    firstCode: rows[0].code,
    hasFirstColors: false,
    nextValue: 0,
  })?.element;
const codeOf = (element?: Element) =>
  element?.closest<HTMLElement>('[data-code]')?.dataset.code;

describe('picking a part on the board', () => {
  it('rings the part that was pressed, on whichever row', () => {
    const parts =
      '.number, [data-douze-anchor="strip"], [data-douze-anchor="total"]';

    rows.forEach((row) => {
      board
        .querySelectorAll(`[data-code="${row.code}"] :is(${parts})`)
        .forEach((element) =>
          expect(find(targetAt(element, row, false)), row.code).toBe(element),
        );
    });
  });

  it('rings the first row that has a part picked in the table', () => {
    const pick = { kind: 'cell', part: 'points', channel: 0 } as const;

    expect(codeOf(find({ ...pick, state: 'received' }))).toBe('BA');
    expect(codeOf(find({ ...pick, state: 'waiting' }))).toBe('TR');
  });

  it('goes to a row that has it when the pressed one is in another state', () => {
    expect(
      codeOf(
        find({
          kind: 'cell',
          state: 'giving',
          part: 'row',
          channel: 0,
          code: 'BA',
        }),
      ),
    ).toBe('GB');
  });

  it("rings the strip's value that was pressed", () => {
    const pick = { kind: 'extra', channel: 0 } as const;

    PREVIEW_POINTS.slice(1).forEach((points) =>
      expect(find({ ...pick, id: 'stripOthers', points })?.textContent).toBe(
        String(points),
      ),
    );
    expect(find({ ...pick, id: 'stripNext', points: 1 })?.textContent).toBe(
      '1',
    );
    expect(find({ ...pick, id: 'stripOthers' })?.textContent).toBe('5');
  });
});
