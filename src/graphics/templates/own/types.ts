import type { EditionShows } from '../../data/editionShows';
import type { Design, DesignTheme, DrawEntry } from '../../model/design';
import type { FillGroup } from '../../page/fillEntries';
import type { FillEntry } from '../countryParts';
import type { DesignKind } from '../designKind';

import type { PictureWords } from './words';

import type { ContestType } from '@/data/contestTypes';

/**
 * Our own designs (docs/graphics-studio.md §14): functions of the open contest
 * and what the fan chose, so they open filled in. Opened in the editor or
 * published, one becomes an ordinary document.
 */

export const OWN_IDS = [
  'news',
  'winner',
  'song',
  'recap',
  'participants',
  'status',
  'qualifiers',
  'resultsList',
  'myTop10',
  'nfLineup',
  'contest',
  'hosts',
] as const;
export type OwnId = (typeof OWN_IDS)[number];

export type OwnShape = 'portrait' | 'wide';
export type OwnBackground = 'flag' | 'theme' | 'bright' | 'dark' | 'picture';
export type NewsMessage = 'in' | 'back' | 'debut' | 'out';

/**
 * What a design's page offers that isn't in the document. Changing one builds
 * the design again; what was typed stays, because element ids never change.
 */
export interface OwnChoices {
  shape: OwnShape;
  background: OwnBackground;
  theme: DesignTheme;
  /** The pictures' words in English, whatever the app's language. */
  english: boolean;
  message: NewsMessage;
  /** Who's in: a name under every heart. */
  names: boolean;
  /** Which stage, for the designs about one; absent = the one they pick. */
  stageId?: string;
  /** My top 10: artists and songs under the rows. */
  songs: boolean;
  /** How many hosts. */
  hosts: number;
  /** Qualifiers: the others too. */
  alsoOut: boolean;
}

/** The lists a fan changed in the form; absent = filled in by themselves. */
export interface OwnLists {
  statuses?: Record<string, string>;
  extra?: DrawEntry[];
}

/** An entry as the contest has it, its flag not turned into an element's. */
export interface OwnStageEntry {
  code: string;
  name: string;
  flag?: string;
  artist?: string;
  song?: string;
}

/** A stage of the running show, or of the setup before one. */
export interface OwnStage {
  id: string;
  name: string;
  isRunning: boolean;
  /** The one on the board now. */
  isInView: boolean;
  isOver: boolean;
  /** The stages its entries go on to; none for a final. */
  goesTo: string[];
  /** Everyone who goes on goes to a final. */
  toFinal: boolean;
  /** In running order. */
  entries: OwnStageEntry[];
}

/** What the open contest knows. Nothing here comes from the sample contest. */
export interface OwnFacts {
  /** "Eurovision 2027". */
  contest: string;
  /** "Eurovision". */
  series: string;
  year: string;
  /** The edition it still is: real statuses, city and dates. */
  edition: { type: ContestType; year: number } | null;
  host: FillEntry;
  /** Everyone the Country field offers, with songs, numbers and points. */
  groups: FillGroup[];
  /** In show order. */
  stages: OwnStage[];
  /** The order of My top 10 this device remembers for the contest. */
  savedTop: string[] | null;
  /** Where and when, while it's known for sure. */
  shows: EditionShows | null;
  /** The logo the fan gave the contest; never an edition's official one. */
  logo: { aspect: number; hasBacking: boolean } | null;
  /** The app's "2026 style (white outline)" heart setting. */
  whiteHearts: boolean;
}

export interface OwnInput {
  facts: OwnFacts;
  choices: OwnChoices;
  /** The Country field's; null for designs without one, or not known yet. */
  entry: FillEntry | null;
  /** Photo element id → its source, for the ones the fan added. */
  photos: Readonly<Record<string, string>>;
  /**
   * Text element id → what the fan typed, where the rest depends on it: a
   * song card with a song isn't laid out as one without.
   */
  typed: Readonly<Record<string, string>>;
  lists: OwnLists;
  /** What the fan picked as the data source, by name; empty for the board. */
  source: { contest?: string; stage?: string };
  words: PictureWords;
  /** The words' language, as the app's own code for it. */
  lang: string;
  /** The design's name in the app's language. */
  name: string;
}

export interface OwnDesign {
  id: OwnId;
  kind: DesignKind;
  /** The one it opens in first. */
  shapes: readonly OwnShape[];
  backgrounds: readonly OwnBackground[];
  /** The Country field: what it opens with. Absent: no such field. */
  country?: (facts: OwnFacts, lastPicked: FillEntry | null) => FillEntry | null;
  /** It opens without a country when `country` has none to give. */
  canBeEmpty?: boolean;
  /** Its form has the data source: another stage, a saved contest. */
  hasData?: boolean;
  /** Photo places it has, filled or not, in the form's order. */
  photos?: (choices: OwnChoices) => readonly string[];
  /** Names of its texts in the form: element id → `graphics.own.field.*`. */
  labels?: Readonly<Record<string, OwnLabel>>;
  build: (input: OwnInput) => Design;
}

export type OwnLabel =
  | 'heading'
  | 'message'
  | 'contest'
  | 'stage'
  | 'city'
  | 'dates'
  | 'vote'
  | 'address'
  | 'host';
