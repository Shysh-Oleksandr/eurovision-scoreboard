import type { CardId, RecapLabel, YearFacts, YearRecap } from './types';

import { CONTEST_TYPE_NAMES, type ContestType } from '@/data/contestTypes';
import { languageTag } from '@/i18n/catalog';

/**
 * The template text of "Your year" (`.scratch/your-year/spec.md` §4.3, §5):
 * which cards show and what each one says, from the facts alone. The AI's
 * blurbs (issue 06) replace a card's lines when they arrive; these stay the
 * fallback. No sentence says "you voted" or "you gave".
 */

/** `useTranslations('yourYear')`, or `createTranslator` in tests. */
export type YearTranslator = (
  key: string,
  values?: Record<string, string | number>,
) => string;

export interface CardText {
  id: CardId;
  heading: string;
  lines: string[];
}

export interface CardContext {
  t: YearTranslator;
  locale: string;
  /** Standard country names by code. */
  countryName: (code: string) => string | undefined;
}

/** Each card shows only when its data exists (spec §4.2). */
export function visibleCards(facts: YearFacts): CardId[] {
  if (facts.tier === 'none') return [];
  const { numbers, look, made, community } = facts;
  const cards: CardId[] = ['numbers'];

  if (facts.edition) cards.push('edition');
  if (facts.champion) cards.push('champion');
  if (facts.douze) cards.push('douze');
  if (facts.juryTelevote) cards.push('juryTelevote');
  if (facts.closestFinish) cards.push('closestFinish');
  // A favourite needs a choice: one contest isn't a habit.
  if (numbers.contestsMade >= 2 && (look.theme || look.host)) {
    cards.push('look');
  }
  if (Object.values(made).some((n) => n > 0)) cards.push('made');
  if (community.likesReceived > 0 || community.followersGained > 0) {
    cards.push('community');
  }
  cards.push('summary');

  return cards;
}

export const editionName = (contestType: ContestType, year: number) =>
  `${CONTEST_TYPE_NAMES[contestType]} ${year}`;

/** A standard theme id (`2026`, `JESC-2021`, `ASIA-2026`) as an edition name. */
export function standardThemeName(id: string): string {
  const match = /^(?:(JESC|ASIA)-)?(\d{4})$/.exec(id);

  if (!match) return id;
  const type: ContestType =
    match[1] === 'JESC' ? 'jesc' : match[1] === 'ASIA' ? 'asia' : 'esc';

  return editionName(type, Number(match[2]));
}

/** A code's name: a standard country, else the facts' custom entry name. */
export function entryName(
  code: string,
  facts: YearFacts,
  ctx: CardContext,
): string {
  return (
    ctx.countryName(code) ?? facts.customNames[code] ?? ctx.t('customEntry')
  );
}

const formatDate = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(languageTag(locale), {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T12:00:00Z`));

/**
 * A month's name in the nominative. `{ month: 'long' }` alone gives the
 * genitive in some languages (Greek "Μαΐου"); with a year beside it the
 * month part is the standalone form ("Μάιος", "maj", "травень").
 */
const monthName = (month: number, locale: string) => {
  const tag = languageTag(locale);
  const name =
    new Intl.DateTimeFormat(tag, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
      .formatToParts(new Date(Date.UTC(2026, month - 1, 15)))
      .find((part) => part.type === 'month')?.value ?? String(month);

  return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
};

/** `Intl.ListFormat`, which this project's TypeScript lib doesn't declare. */
const { ListFormat } = Intl as unknown as {
  ListFormat?: new (
    locale: string,
    options: { style: 'long'; type: 'conjunction' },
  ) => { format: (items: string[]) => string };
};

export const joinList = (items: string[], locale: string) =>
  ListFormat
    ? new ListFormat(languageTag(locale), {
        style: 'long',
        type: 'conjunction',
      }).format(items)
    : items.join(', ');

/** First letter up, for a line that starts with a phrase ("3 contests"). */
export const sentence = (text: string, locale: string) =>
  text.charAt(0).toLocaleUpperCase(languageTag(locale)) + text.slice(1);

function numbersLines(facts: YearFacts, { t, locale }: CardContext) {
  const n = facts.numbers;
  const parts = [
    t('cards.numbers.made', { count: n.contestsMade }),
    t('cards.numbers.finished', { count: n.contestsFinished }),
    ...(n.stagesRun > 0
      ? [t('cards.numbers.stages', { count: n.stagesRun })]
      : []),
    ...(n.nationalFinals > 0
      ? [t('cards.numbers.nationalFinals', { count: n.nationalFinals })]
      : []),
  ];
  const lines = [`${sentence(joinList(parts, locale), locale)}.`];

  if (n.busiestDay) {
    lines.push(
      t('cards.numbers.busiestDay', {
        date: formatDate(n.busiestDay.date, locale),
        count: n.busiestDay.contests,
      }),
    );
  }
  if (n.busiestMonth) {
    lines.push(
      t('cards.numbers.busiestMonth', {
        month: monthName(n.busiestMonth.month, locale),
        count: n.busiestMonth.contests,
      }),
    );
  }

  return lines;
}

function cardLines(
  id: CardId,
  facts: YearFacts,
  ctx: CardContext,
  label: RecapLabel | null,
): string[] {
  const { t } = ctx;
  const capped = facts.decoded.capped
    ? [t('capped', { count: facts.decoded.contests })]
    : [];

  switch (id) {
    case 'numbers':
      return numbersLines(facts, ctx);
    case 'edition': {
      const e = facts.edition!;
      const edition = editionName(e.contestType, e.year);

      return [
        e.distinctEditions > 1
          ? t('cards.edition.body', {
              count: e.contests,
              edition,
              editions: e.distinctEditions,
            })
          : t('cards.edition.bodyOnly', { edition }),
        ...capped,
      ];
    }
    case 'champion': {
      const c = facts.champion!;

      return [
        t('cards.champion.body', {
          count: c.wins,
          country: entryName(c.code, facts, ctx),
        }),
        t('cards.champion.winners', { count: c.distinctWinners }),
      ];
    }
    case 'douze': {
      const d = facts.douze!;

      return [
        t(d.allTwelve ? 'cards.douze.body' : 'cards.douze.bodyTop', {
          count: d.count,
          country: entryName(d.code, facts, ctx),
        }),
        ...capped,
      ];
    }
    case 'juryTelevote': {
      const j = facts.juryTelevote!;
      const lines = [
        t('cards.juryTelevote.usual', {
          mode: t(`cards.juryTelevote.modes.${j.usualMode}`),
        }),
      ];

      if (j.splitFinals > 0) {
        lines.push(
          t('cards.juryTelevote.split', {
            count: j.splitFinals,
            jury: j.juryWinnerWon,
            televote: j.televoteWinnerWon,
          }),
        );
      }

      return lines;
    }
    case 'closestFinish': {
      const c = facts.closestFinish!;
      const values = {
        first: entryName(c.first, facts, ctx),
        second: entryName(c.second, facts, ctx),
        contest: c.contestName || t('privateContest'),
      };

      return [
        c.margin === 0
          ? t('cards.closestFinish.tie', values)
          : t('cards.closestFinish.body', { ...values, margin: c.margin }),
      ];
    }
    case 'look': {
      const { theme, host } = facts.look;
      const lines: string[] = [];

      if (theme) {
        lines.push(
          t('cards.look.theme', {
            count: theme.contests,
            theme:
              theme.kind === 'standard'
                ? standardThemeName(theme.id)
                : theme.name || t('customTheme'),
          }),
        );
      }
      if (host) {
        lines.push(
          t('cards.look.host', {
            count: host.contests,
            country: entryName(host.code, facts, ctx),
          }),
        );
      }

      return lines;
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

      return [t('cards.made.body', { list: joinList(parts, ctx.locale) })];
    }
    case 'community': {
      const c = facts.community;

      return [
        ...(c.likesReceived > 0
          ? [t('cards.community.likes', { count: c.likesReceived })]
          : []),
        ...(c.followersGained > 0
          ? [t('cards.community.followers', { count: c.followersGained })]
          : []),
      ];
    }
    case 'summary':
      return label ? [labelWhy(label, ctx.t)] : [];
  }
}

export const labelName = (label: RecapLabel, t: YearTranslator) =>
  t(`labels.${label.id}.name`);

export const labelWhy = (label: RecapLabel, t: YearTranslator) =>
  t(`labels.${label.id}.why`, label.values);

/** Every visible card with its heading and template lines. */
export function buildCards(recap: YearRecap, ctx: CardContext): CardText[] {
  return visibleCards(recap.facts).map((id) => ({
    id,
    heading: ctx.t(`cards.${id}.heading`),
    lines: cardLines(id, recap.facts, ctx, recap.label),
  }));
}

/**
 * The AI's text for a card when it may be shown: written for this recap's
 * facts and in the reader's language (spec §7.3, §9). Else null.
 */
export function aiBlurb(
  recap: YearRecap,
  id: CardId,
  locale: string,
): string | null {
  const { ai } = recap;

  if (!ai || recap.moderated || ai.locale !== locale) return null;

  return ai.blurbs[id]?.trim() || null;
}

/** The label's "why": the AI's when it may be shown, else the template. */
export function shownLabelWhy(
  recap: YearRecap,
  t: YearTranslator,
  locale: string,
): string | null {
  if (!recap.label) return null;
  const { ai } = recap;

  if (ai?.labelWhy && !recap.moderated && ai.locale === locale) {
    return ai.labelWhy;
  }

  return labelWhy(recap.label, t);
}

/** Up to four headline numbers for the share image. */
export function headlineStats(recap: YearRecap, ctx: CardContext): string[] {
  const { facts } = recap;
  const { t } = ctx;
  const stats = [
    sentence(
      t('cards.numbers.made', { count: facts.numbers.contestsMade }),
      ctx.locale,
    ),
  ];

  if (facts.champion) {
    stats.push(
      t('cards.champion.body', {
        count: facts.champion.wins,
        country: entryName(facts.champion.code, facts, ctx),
      }),
    );
  }
  if (facts.douze) {
    stats.push(
      t(facts.douze.allTwelve ? 'cards.douze.body' : 'cards.douze.bodyTop', {
        count: facts.douze.count,
        country: entryName(facts.douze.code, facts, ctx),
      }),
    );
  }
  if (facts.edition) {
    stats.push(
      `${t('cards.edition.heading')}: ${editionName(
        facts.edition.contestType,
        facts.edition.year,
      )}`,
    );
  }

  return stats.slice(0, 4);
}
