import { useLocale, useTranslations } from 'next-intl';
import React, { useCallback } from 'react';

import { triviaCountryName } from './countryNames';
import type {
  QuizChoice,
  QuizFact,
  QuizFilter,
  QuizQuestion,
} from './quiz/types';
import type { TriviaEntry, TriviaIndex } from './triviaIndex';
import { slotsOf, winnersOf } from './triviaIndex';
import { useTriviaText } from './useTriviaText';

import { formatList } from '@/helpers/formatList';
import { languageTag } from '@/i18n/catalog';

/** Givers named one by one up to this many; more are counted. */
const NAMED_GIVERS = 6;

const Strong = (chunks: React.ReactNode) => (
  <strong className="font-bold text-white">{chunks}</strong>
);

/** "Loreen – Euphoria". */
export const entryLine = (entry: TriviaEntry) =>
  `${entry.artist} – ${entry.song}`;

/**
 * The Quiz's words (docs/trivia.md §11): each question as the player reads
 * it, each option's label, the answer in a few words and the fact shown
 * after it, all made from the data in the player's language.
 */
export const useQuizText = (index: TriviaIndex) => {
  const t = useTranslations('trivia.quiz');
  const text = useTriviaText();
  const locale = useLocale();
  const list = useCallback(
    (names: string[]) => formatList(names, languageTag(locale)),
    [locale],
  );
  const entry = (id: string) => index.byId.get(id) as TriviaEntry;
  const country = (code: string) => triviaCountryName(code);

  const filterName = (filter: QuizFilter) => t(`filterName.${filter}`);

  const prompt = (question: QuizQuestion): string => {
    const p = question.prompt;

    switch (p.type) {
      case 'winner':
      case 'order':
      case 'higherLower':
      case 'hostCity':
      case 'nulPoints':
      case 'notQualified':
        return t(`q.${p.type}`, { year: String(p.year) });
      case 'songCountry':
      case 'songArtist': {
        const e = entry(p.entryId);

        return t(p.withYear ? `q.${p.type}Year` : `q.${p.type}`, {
          song: e.song,
          year: String(e.year),
        });
      }
      case 'artistSong': {
        const e = entry(p.entryId);

        return t(p.withYear ? 'q.artistSongYear' : 'q.artistSong', {
          artist: e.artist,
          year: String(e.year),
        });
      }
      case 'twelve': {
        const e = entry(p.entryId);
        const channel = p.channel
          ? p.channel === 'jury'
            ? 'Jury'
            : 'Televote'
          : '';

        return t(`q.twelve${p.flipped ? 'Not' : ''}${channel}`, {
          country: country(e.code),
          year: String(e.year),
        });
      }
      case 'cityYear':
        return t('q.cityYear', { city: p.city });
      case 'slogan':
        return t('q.slogan', { slogan: p.slogan });
      case 'running':
        return t(p.slot === 'first' ? 'q.runningFirst' : 'q.runningLast', {
          year: String(p.year),
        });
    }
  };

  /** The entry a question is about, shown under it (who got the 12s). */
  const subjectOf = (question: QuizQuestion): TriviaEntry | null =>
    question.prompt.type === 'twelve' ? entry(question.prompt.entryId) : null;

  /** An option in a few words (the end's list, screen readers). */
  const choiceText = (choice: QuizChoice): string => {
    switch (choice.kind) {
      case 'country':
        return country(choice.code);
      case 'entry': {
        const e = entry(choice.id);

        return `${country(e.code)}, ${entryLine(e)}`;
      }
      case 'artist':
        return entry(choice.id).artist;
      case 'song':
        return entry(choice.id).song;
      case 'city':
        return choice.city;
      default:
        return String(choice.year);
    }
  };

  /** The right answer in a few words. */
  const answerText = (question: QuizQuestion): string =>
    question.kind === 'choice'
      ? choiceText(question.choices[question.answer])
      : list(question.answer.map((id) => country(entry(id).code)));

  const resultFact = (
    e: TriviaEntry,
    withRunning: boolean,
  ): React.ReactNode => {
    const values = {
      entry: entryLine(e),
      country: country(e.code),
      year: String(e.year),
      b: Strong,
    };
    const { final, semi } = e;

    if (final?.place !== undefined && final.points !== undefined) {
      const slots = withRunning
        ? slotsOf(index.editions.get(e.year)!, 'GF')
        : undefined;

      if (slots) {
        return t.rich('fact.running', {
          ...values,
          running: final.running,
          slots,
          place: text.ordinal(final.place),
          points: final.points,
        });
      }

      return final.place === 1
        ? t.rich('fact.won', { ...values, points: final.points })
        : t.rich('fact.place', {
            ...values,
            place: text.ordinal(final.place),
            points: final.points,
          });
    }
    if (!final && semi?.place !== undefined && semi.points !== undefined) {
      return t.rich('fact.semi', {
        ...values,
        place: text.ordinal(semi.place),
        points: semi.points,
        stage: t(`fact.stage.${e.year < 2008 ? 'SF' : semi.stage}`),
      });
    }

    return t.rich('fact.sung', values);
  };

  /** The line of fact shown after the answer. */
  const fact = (question: QuizQuestion): React.ReactNode => {
    const f: QuizFact = question.fact;

    switch (f.kind) {
      case 'edition': {
        const edition = index.editions.get(f.year);
        const winners = winnersOf(index, f.year);

        if (!edition || !winners.length) return null;
        if (winners.length > 1) {
          return t('fact.editionShared', {
            city: edition.city,
            year: String(f.year),
            countries: list(winners.map((w) => country(w.code))),
          });
        }

        const [winner] = winners;
        const values = {
          city: edition.city,
          year: String(f.year),
          country: country(winner.code),
          entry: entryLine(winner),
          points: winner.final?.points ?? 0,
          b: Strong,
        };

        if (winner.final?.points === undefined) {
          return t.rich('fact.editionNoPoints', values);
        }

        return edition.onBehalfOf
          ? t.rich('fact.editionFor', {
              ...values,
              behalf: country(edition.onBehalfOf),
            })
          : t.rich('fact.edition', values);
      }
      case 'result':
        return resultFact(entry(f.entryId), question.prompt.type === 'running');
      case 'places':
        return t('fact.places', {
          list: list(
            f.entryIds.map((id) => {
              const e = entry(id);

              return t('fact.placesItem', {
                country: country(e.code),
                place: text.ordinal(e.final?.place ?? 0),
                points: e.final?.points ?? 0,
              });
            }),
          ),
        });
      case 'twelves': {
        const e = entry(f.entryId);
        const channel = f.channel
          ? f.channel === 'jury'
            ? 'Jury'
            : 'Televote'
          : '';
        const values = {
          country: country(e.code),
          place: text.ordinal(e.final?.place ?? 0),
          points: e.final?.points ?? 0,
          b: Strong,
        };

        return f.givers.length > NAMED_GIVERS
          ? t.rich(`fact.twelvesMany${channel}`, {
              ...values,
              count: f.givers.length,
            })
          : t.rich(`fact.twelves${channel}`, {
              ...values,
              givers: list(f.givers.map(country)),
            });
      }
    }
  };

  return {
    filterName,
    prompt,
    subjectOf,
    choiceText,
    answerText,
    fact,
    ordinal: text.ordinal,
    entry,
  };
};

export type QuizText = ReturnType<typeof useQuizText>;
