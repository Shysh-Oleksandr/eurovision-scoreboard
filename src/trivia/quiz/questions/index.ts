import type { QuizGenerator, QuizQuestionType } from '../types';

import { higherLowerQuestion } from './higherLower';
import { cityYearQuestion, hostCityQuestion } from './hostCity';
import { notQualifiedQuestion } from './notQualified';
import { nulPointsQuestion } from './nulPoints';
import { orderQuestion } from './order';
import { runningQuestion } from './running';
import { sloganQuestion } from './slogan';
import { songArtistQuestion, artistSongQuestion } from './songArtist';
import { songCountryQuestion } from './songCountry';
import { twelveQuestion } from './twelve';
import { winnerQuestion } from './winner';

/** Every question type's generator. */
export const QUIZ_GENERATORS: Record<QuizQuestionType, QuizGenerator> = {
  winner: winnerQuestion,
  songCountry: songCountryQuestion,
  songArtist: songArtistQuestion,
  artistSong: artistSongQuestion,
  order: orderQuestion,
  higherLower: higherLowerQuestion,
  twelve: twelveQuestion,
  hostCity: hostCityQuestion,
  cityYear: cityYearQuestion,
  slogan: sloganQuestion,
  running: runningQuestion,
  notQualified: notQualifiedQuestion,
  nulPoints: nulPointsQuestion,
};

/**
 * How often a round reaches for each type. A question asked both ways
 * (who sang it / which song; where / which year) shares one type's weight.
 */
export const QUIZ_TYPE_WEIGHTS: Record<QuizQuestionType, number> = {
  winner: 1,
  songCountry: 1,
  songArtist: 0.5,
  artistSong: 0.5,
  order: 1,
  higherLower: 1,
  twelve: 1,
  hostCity: 0.6,
  cityYear: 0.4,
  slogan: 0.6,
  running: 0.8,
  notQualified: 0.8,
  nulPoints: 0.6,
};
