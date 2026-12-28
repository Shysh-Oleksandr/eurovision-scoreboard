import {
  aiBlurb,
  buildCards,
  CardContext,
  editionName,
  entryName,
  joinList,
  labelName,
  sentence,
  shownLabelWhy,
  standardThemeName,
} from './cards';
import type { CardId, YearRecap } from './types';

import { getContestKey } from '@/data/contestTypes';
import { themes } from '@/theme/themes';

/**
 * "Your year" told the spokesperson's way (`.impeccable/surfaces/src-
 * components-youryear-youryearmodal-tsx.md`): one call per card, in the
 * simulation's voter window. A picture (a flag, two flags, the flags of
 * every winner, the edition's own background, or a number in the board's
 * points box), a caption bar (title and caption) and the call's line: the
 * AI's blurb when it may be shown, else the template text.
 */

export type CallPicture =
  | ({ kind: 'flag' } & CallFlag)
  | { kind: 'pair'; first: CallFlag; second: CallFlag }
  | { kind: 'image'; src: string }
  | { kind: 'points'; value: number | string }
  /** Two points boxes side by side, each named (jury against televote). */
  | { kind: 'versus'; sides: Array<{ label: string; value: number }> }
  /** The finale: the board's 12 on the stage (the active theme's picture). */
  | { kind: 'douze'; src?: string };

export interface CallFlag {
  code: string;
  name: string;
  /** A custom entry's own flag; a country's is drawn from its code. */
  flag?: string;
}

export interface Call {
  id: CardId;
  picture: CallPicture;
  /** A name or a short phrase; `sentence` titles aren't set in capitals. */
  title: string;
  sentence: boolean;
  caption: string;
  /** The caption reads before the title ("And our 12 points go to…"). */
  captionFirst?: boolean;
  /** The label's call: its title is the surface's one big moment. */
  isLabel?: boolean;
  lines: string[];
}

/** A built-in theme's background image, for the edition and look calls. */
export function themeBackground(themeKey: string): string | undefined {
  const background = themes[themeKey as keyof typeof themes]?.backgroundImage;

  return typeof background === 'string' && background ? background : undefined;
}

/** What the calls need from outside the `yourYear` messages. */
export interface CallExtras {
  juryName: string;
  televoteName: string;
  /** The active theme's background: the finale's stage. */
  stageImage?: string;
}

export function buildCalls(
  recap: YearRecap,
  ctx: CardContext,
  extras: CallExtras,
): Call[] {
  const { facts } = recap;
  const { t, locale } = ctx;
  const flag = (code: string): CallFlag => ({
    code,
    name: entryName(code, facts, ctx),
    ...(facts.customFlags?.[code] ? { flag: facts.customFlags[code] } : {}),
  });

  return buildCards(recap, ctx).map((card): Call => {
    const lines = (() => {
      if (card.id === 'summary') {
        const why = shownLabelWhy(recap, t, locale);

        return why ? [why] : [];
      }
      const blurb = aiBlurb(recap, card.id, locale);

      return blurb ? [blurb] : card.lines;
    })();
    const base = { id: card.id, caption: card.heading, lines };

    switch (card.id) {
      case 'numbers': {
        const n = facts.numbers;
        // The title has the count; the line is the busiest day, else the rest.
        const rest = [
          t('cards.numbers.finished', { count: n.contestsFinished }),
          ...(n.stagesRun > 0
            ? [t('cards.numbers.stages', { count: n.stagesRun })]
            : []),
          ...(n.nationalFinals > 0
            ? [t('cards.numbers.nationalFinals', { count: n.nationalFinals })]
            : []),
        ];
        const line = n.busiestDay
          ? card.lines[1]
          : `${sentence(joinList(rest, locale), locale)}.`;

        return {
          ...base,
          lines: aiBlurb(recap, 'numbers', locale) ? lines : [line],
          picture: { kind: 'points', value: n.contestsMade },
          title: t('cards.numbers.made', { count: n.contestsMade }),
          sentence: false,
        };
      }
      case 'edition': {
        const e = facts.edition!;
        const src = themeBackground(
          getContestKey(String(e.year), e.contestType),
        );

        return {
          ...base,
          // Editions before the built-in themes: the year, set on the board.
          picture: src
            ? { kind: 'image', src }
            : { kind: 'points', value: String(e.year) },
          title: editionName(e.contestType, e.year),
          sentence: false,
        };
      }
      case 'champion': {
        const entry = flag(facts.champion!.code);

        return {
          ...base,
          picture: { kind: 'flag', ...entry },
          lines: aiBlurb(recap, 'champion', locale)
            ? lines
            : card.lines.slice(0, 1),
          title: entry.name,
          sentence: false,
        };
      }
      case 'douze': {
        const entry = flag(facts.douze!.code);

        return {
          ...base,
          picture: { kind: 'flag', ...entry },
          title: entry.name,
          sentence: false,
        };
      }
      case 'juryTelevote': {
        const j = facts.juryTelevote!;
        const ai = aiBlurb(recap, 'juryTelevote', locale);
        const [usual, split] = card.lines;

        return {
          ...base,
          picture:
            j.splitFinals > 0
              ? {
                  kind: 'versus',
                  sides: [
                    { label: extras.juryName, value: j.juryWinnerWon },
                    { label: extras.televoteName, value: j.televoteWinnerWon },
                  ],
                }
              : extras.stageImage
              ? { kind: 'image', src: extras.stageImage }
              : { kind: 'points', value: j.finals },
          lines: ai ? [ai] : [split ?? usual],
          title: card.heading,
          caption: t('cards.juryTelevote.finals', {
            count: j.splitFinals > 0 ? j.splitFinals : j.finals,
          }),
          sentence: true,
        };
      }
      case 'closestFinish': {
        const c = facts.closestFinish!;
        const first = flag(c.first);
        const second = flag(c.second);

        return {
          ...base,
          picture: { kind: 'pair', first, second },
          title: `${first.name} – ${second.name}`,
          sentence: false,
        };
      }
      case 'look': {
        const { theme, host } = facts.look;
        const src =
          theme?.kind === 'standard' ? themeBackground(theme.id) : undefined;

        const ai = aiBlurb(recap, 'look', locale);

        if (src && theme) {
          return {
            ...base,
            lines: ai ? [ai] : card.lines.slice(0, 1),
            picture: { kind: 'image', src },
            title: standardThemeName(theme.id),
            sentence: false,
          };
        }
        if (host) {
          const entry = flag(host.code);

          return {
            ...base,
            lines: ai ? [ai] : card.lines.slice(-1),
            picture: { kind: 'flag', ...entry },
            title: entry.name,
            sentence: false,
          };
        }

        return {
          ...base,
          picture: { kind: 'points', value: theme?.contests ?? 0 },
          title: theme?.name || t('customTheme'),
          sentence: true,
        };
      }
      case 'made': {
        const parts = (
          [
            'themes',
            'customEntries',
            'designs',
            'seasons',
            'calendarEvents',
          ] as const
        )
          .filter((key) => facts.made[key] > 0)
          .map((key) => t(`cards.made.${key}`, { count: facts.made[key] }));
        const ai = aiBlurb(recap, 'made', locale);

        return {
          ...base,
          picture: {
            kind: 'points',
            value: Object.values(facts.made).reduce((a, b) => a + b, 0),
          },
          // The list names what the number counts.
          title: sentence(joinList(parts, locale), locale),
          caption: card.heading,
          lines: ai ? [ai] : [],
          sentence: true,
        };
      }
      case 'community': {
        const c = facts.community;
        const ai = aiBlurb(recap, 'community', locale);
        const [first, second] = card.lines;

        return {
          ...base,
          picture: {
            kind: 'points',
            value: c.likesReceived || c.followersGained,
          },
          title: first,
          caption: card.heading,
          lines: ai ? [ai] : second ? [second] : [],
          sentence: true,
        };
      }
      case 'summary':
      default:
        return {
          ...base,
          picture: { kind: 'douze', src: extras.stageImage },
          title: recap.label ? labelName(recap.label, t) : card.heading,
          caption: t('twelvePoints'),
          captionFirst: true,
          isLabel: true,
          sentence: false,
        };
    }
  });
}
