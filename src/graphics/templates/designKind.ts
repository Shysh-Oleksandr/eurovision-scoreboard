import { Design, walkElements } from '../model/design';

/**
 * What a design is about: Community's Type filter (docs/graphics-studio.md
 * §9). The backend has the same list (`designs/design-kinds.ts`); names are
 * `graphics.kinds.*`.
 */
export const DESIGN_KINDS = [
  'country-news',
  'participants',
  'voting-recap',
  'contest-card',
  'winner',
  'results',
  'running-order',
  'song-card',
  'ranking',
  'people',
  'stats',
  'vote-screen',
  'other',
] as const;

export type DesignKind = (typeof DESIGN_KINDS)[number];

/**
 * Words fans put on their designs, in the languages they make them in, the
 * more telling first. From the research on all public designs of December
 * 2026 (typos included: "Comfirmed Participation" is the most used one).
 */
const WORDS: [DesignKind, RegExp][] = [
  [
    'voting-recap',
    /recap|vote now|place your votes|votes opening|vote in comment|opening and interval/iu,
  ],
  [
    'country-news',
    /con?m?firm|participation|welcome.{0,3}back|good\s?bye|withdr|debut|guest participant|is back|not return|not permitted|bem vindo de volta|nuevo pa|will not participate|participation update|not in!|welcome:|back!|підтвердж|дебют|повернен|bestätigt|teilnahme|confirmad|confermat|potwierdz|επιβεβαι/iu,
  ],
  [
    'winner',
    /winner|we have|\bwins\b|congrat|перемож|gewinner|sieger|ganador|vencedor|vincitor|gagnant|zwycięz|νικητ/iu,
  ],
  [
    'participants',
    /particip|contestants|paesi|pa[ií]ses|countries|kraini|країн|claiming|учасник|забран|\ball \d+|teilnehm|länder|uczestni|χώρες/iu,
  ],
  [
    'running-order',
    /allocation|semi-?final.{0,3}draw|auslosung|κλήρωση|heats? allo|allo(?:c|cation)? draw|qualif|eliminated|compet(?:ing|e) in|running|startreihen|orden de|порядок виступ/iu,
  ],
  [
    'people',
    /short-?list|шорт-?л[иі]ст|\bhosts\b|хост|ведучі|moderator|presentador/iu,
  ],
  [
    'song-card',
    /meet (?:the|your|you|last)|representing|artist|артист|order of perf/iu,
  ],
  ['ranking', /my top|\btop 1|ranking|мій топ|mi top/iu],
  [
    'results',
    /\bresults?\b|ergebnis|resultad|risultat|résultat|wyniki|результат|αποτελέσμ/iu,
  ],
  [
    'contest-card',
    /\bhost\b|\bcity\b|\bdates\b|welcome to|\d+ ?[-–] ?\d+ (?:dec|jan|nov|may|june)|стає|vision|euro|contest|song|євробач|конкурс/iu,
  ],
];

/** Kinds a board of results is more likely than. */
const BESIDE_A_BOARD = new Set<DesignKind | undefined>([
  undefined,
  'contest-card',
  'participants',
  'winner',
  'country-news',
]);

const MANY_COUNTRIES = 8;

/**
 * The type a design most likely is: by its elements first, then by the words
 * in its name and texts. Only ever a suggestion, its maker has the last word.
 */
export function suggestKind(design: Design, name: string): DesignKind {
  const count: Record<string, number> = {};
  const texts = [name];

  walkElements(design.elements, (el) => {
    if (el.hidden) return;
    count[el.type] = (count[el.type] ?? 0) + 1;
    if (el.type === 'text') texts.push(el.text);
  });
  if (count.stats) return 'stats';
  if (count.draw) return 'running-order';
  if (count.participants) return 'participants';

  const words = texts.join(' | ').replace(/\s+/g, ' ');
  const byWords = WORDS.find(([, pattern]) => pattern.test(words))?.[0];

  if (count.scoreboard && BESIDE_A_BOARD.has(byWords)) return 'results';
  if (
    (!byWords || byWords === 'contest-card') &&
    (count.flag ?? 0) + (count.image ?? 0) >= MANY_COUNTRIES
  ) {
    return 'participants';
  }

  return byWords ?? 'other';
}
