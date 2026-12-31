import React from 'react';

import type { PreviewBoardRow, PreviewView } from './previewBoardRows';
import PreviewRow from './PreviewRow';
import type { ThemePreviewLook } from './PreviewScene';
import type { PreviewVote } from './usePreviewVote';

/** A row and the gap under it, in the board's own px. */
export const ROW_STEP = 41;
export const ROW_GAP = 6;
/**
 * The narrowest a row gets before the board is drawn smaller instead: a
 * board's column on a computer. Names are cut here only where they are there.
 */
export const ROW_WIDTH = 372;
export const MIN_ZOOM = 0.66;

interface PreviewRowsProps {
  look: ThemePreviewLook;
  view: PreviewView;
  rows: readonly PreviewBoardRow[];
  shown: ReadonlySet<string>;
  vote: PreviewVote;
  /** The shown rows from the top, and the order their numbers follow. */
  slots: readonly string[];
  places: readonly string[];
  className?: string;
  onClick?: React.MouseEventHandler;
}

/** The preview's rows at their places; yours climbs with the points given. */
const PreviewRows: React.FC<PreviewRowsProps> = ({
  look,
  view,
  rows,
  shown,
  vote,
  slots,
  places,
  className = '',
  onClick,
}) => (
  <div
    className={`dp-te-rows ${className}`}
    onClick={onClick}
    data-live={vote.given ? '' : undefined}
    data-fading={vote.isFading ? '' : undefined}
    style={{ height: slots.length * ROW_STEP - ROW_GAP }}
  >
    {rows.map((row) => {
      if (!shown.has(row.code)) return null;

      const { isMine = false } = row;

      return (
        <div
          key={`${view}-${row.code}${isMine ? `-${vote.run}` : ''}`}
          className="dp-te-row"
          data-code={row.code}
          data-mine={isMine && vote.given ? '' : undefined}
          data-climb={isMine ? vote.climb ?? undefined : undefined}
          style={{
            transform: `translateY(${slots.indexOf(row.code) * ROW_STEP}px)`,
          }}
        >
          <PreviewRow
            look={look}
            row={row}
            place={places.indexOf(row.code)}
            given={isMine ? vote.given : null}
            isDouze={isMine && vote.isDouze}
            moves={isMine && vote.moves}
          />
        </div>
      );
    })}
  </div>
);

export default PreviewRows;
