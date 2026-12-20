'use client';
import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import { CLUE_ORDER, DailyClueKind } from '../daily/clues';
import { DAILY_POINTS, DailyGameState } from '../daily/game';
import { useTriviaText } from '../useTriviaText';

import { getSpecialBackgroundStyle } from '@/components/countryItem/utils/gradientUtils';
import { useGeneralStore } from '@/state/generalStore';
import useThemeSpecifics from '@/theme/useThemeSpecifics';

type ChipState = 'lost' | 'now' | 'locked' | 'won' | 'spare';

const chipStateOf = (index: number, game: DailyGameState): ChipState => {
  if (game.finished) {
    if (!game.solved) return 'lost';
    const solvedAt = game.guesses.length - 1;

    if (index < solvedAt) return 'lost';

    return index === solvedAt ? 'won' : 'spare';
  }
  if (index < game.misses) return 'lost';

  return index === game.misses ? 'now' : 'locked';
};

interface PointsStripProps {
  game: DailyGameState;
  /** The clue shown in the window; its chip is underlined. */
  selected?: number;
  onSelect?: (index: number) => void;
  /** The small version over the result: no clue names, nothing to tap. */
  compact?: boolean;
  /**
   * Each chip's clue, short and in full (the daily puzzle's by default; a
   * scoreboard row has its own).
   */
  clues?: readonly { short: string; name: string }[];
}

/**
 * What a right guess still scores, as the theme's own points strip: 12 10 8
 * 7 6 5. A miss or a skip empties the chip and opens the clue under the
 * next one. Every chip names its clue; the open ones can be tapped to read
 * that clue again.
 */
const PointsStrip: React.FC<PointsStripProps> = ({
  game,
  selected,
  onSelect,
  compact = false,
  clues,
}) => {
  const t = useTranslations('trivia');
  const text = useTriviaText();
  const { roundedCountryContainer: rounded } = useThemeSpecifics();
  const overrides = useGeneralStore((s) => s.customTheme?.overrides || null);
  const themeYear = useGeneralStore(
    (s) => s.customTheme?.baseThemeYear ?? s.themeYear,
  );
  const shape = rounded ? 'rounded-full' : 'rounded-[6px]';
  const idleStyle = getSpecialBackgroundStyle(
    'bg-panelInfo-inactiveBg',
    overrides,
    themeYear,
  );

  return (
    <ol
      aria-label={t('strip.label')}
      className={`grid grid-cols-6 ${
        compact ? 'gap-1 px-1' : 'gap-0.5 px-1.5 pb-2 pt-2.5'
      }`}
    >
      {DAILY_POINTS.map((points, index) => {
        const state = chipStateOf(index, game);
        const kind: DailyClueKind = CLUE_ORDER[index];
        const short = clues?.[index]?.short ?? text.clueShort(kind);
        const name = clues?.[index]?.name ?? text.clueName(kind);
        const open = state === 'lost' || state === 'now';
        const chipClass = {
          lost: 'bg-transparent text-white/40 line-through decoration-2 shadow-[inset_0_0_0_1.5px_var(--hair-2)]',
          now: 'bg-panelInfo-activeBg text-panelInfo-activeText font-bold shadow-[0_0_0_2px_var(--accent)]',
          locked:
            'bg-panelInfo-inactiveBg text-panelInfo-inactiveText opacity-50',
          won: 'bg-countryItem-douzePointsBg text-countryItem-douzePointsText font-extrabold shadow-[0_0_0_2px_var(--accent)]',
          spare:
            'bg-panelInfo-inactiveBg text-panelInfo-inactiveText opacity-30',
        }[state];
        const chip = (
          <>
            <span
              className={`grid size-9 place-items-center text-[15px] font-bold tabular-nums transition-colors duration-300 ${shape} ${chipClass}`}
              style={
                state === 'locked' || state === 'spare' ? idleStyle : undefined
              }
            >
              {points}
            </span>
            {!compact && (
              <span
                className={`flex max-w-full items-center gap-0.5 pb-0.5 text-[11px] font-bold leading-tight ${
                  selected === index
                    ? 'text-white shadow-[0_2px_0_var(--accent)]'
                    : 'text-white/70'
                }`}
              >
                {state === 'locked' ? (
                  <Lock className="size-3 text-white/40" aria-hidden="true" />
                ) : (
                  <span className="truncate">{short}</span>
                )}
              </span>
            )}
          </>
        );
        const label = t('strip.chip', {
          points,
          state: t(`strip.${state === 'now' ? 'next' : state}`),
        });

        return (
          <li key={points} className="min-w-0">
            {open && onSelect && !compact ? (
              <button
                type="button"
                onClick={() => onSelect(index)}
                aria-label={`${label}, ${name}`}
                aria-pressed={selected === index}
                className="flex w-full flex-col items-center gap-1.5 rounded-[9px] py-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                {chip}
              </button>
            ) : (
              <div
                role="img"
                aria-label={label}
                className="flex w-full flex-col items-center gap-1.5 py-0.5"
              >
                {chip}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default PointsStrip;
