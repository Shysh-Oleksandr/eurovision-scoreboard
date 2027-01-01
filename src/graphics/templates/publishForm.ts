import {
  CountryParts,
  Design,
  OneCountryParts,
  TemplateField,
} from '../model/design';

import type { OwnName } from './countryNames';
import { countryPartsOf, filledTexts, recogniseCountry } from './countryParts';
import { templateFieldCandidates } from './fields';
import { FormField, formFieldsOf } from './formFields';

/**
 * What a maker decides when publishing (docs/graphics-studio.md §9): what the
 * Country field fills, which other fields there are and what they're called.
 */

/** The parts of a one-country design that can be switched off on their own. */
export const COUNTRY_PARTS = [
  'flag',
  'name',
  'number',
  'pair',
  'artist',
  'song',
  'place',
  'points',
] as const;
export type CountryPart = (typeof COUNTRY_PARTS)[number];

export const partsFound = (parts: OneCountryParts): CountryPart[] =>
  COUNTRY_PARTS.filter((part) => {
    switch (part) {
      case 'flag':
        return !!(parts.flags || parts.picture);
      case 'name':
        return !!(parts.names || parts.nameIn);
      default:
        return !!parts[part];
    }
  });

/** The parts without those switched off; null when nothing is left. */
export function withoutParts(
  parts: CountryParts,
  /** Parts of one country, or the numbers of several flags' places. */
  off: ReadonlySet<string>,
): CountryParts | null {
  if (parts.kind !== 'one') {
    const slots = parts.slots.filter((_, i) => !off.has(String(i)));

    return slots.length ? { ...parts, slots } : null;
  }
  const next: OneCountryParts = {
    kind: 'one',
    home: parts.home,
    ...(off.has('flag') ? {} : { flags: parts.flags, picture: parts.picture }),
    ...(off.has('name') ? {} : { names: parts.names, nameIn: parts.nameIn }),
    ...(off.has('number') ? {} : { number: parts.number }),
    ...(off.has('pair') ? {} : { pair: parts.pair }),
    ...(off.has('artist') ? {} : { artist: parts.artist }),
    ...(off.has('song') ? {} : { song: parts.song }),
    ...(off.has('place') ? {} : { place: parts.place }),
    ...(off.has('points') ? {} : { points: parts.points, lead: parts.lead }),
    words: parts.words,
  };

  return partsFound(next).length
    ? (JSON.parse(JSON.stringify(next)) as OneCountryParts)
    : null;
}

/** Every element the Country field takes care of. */
export const elementsOf = (parts: CountryParts): string[] =>
  parts.kind === 'one'
    ? [
        ...(parts.flags ?? []),
        ...(parts.picture ? [parts.picture] : []),
        ...filledTexts(parts),
      ]
    : parts.slots.flatMap(({ flag, name }) => (name ? [flag, name] : [flag]));

export interface PublishSeed {
  /** What the app recognised, or the maker chose before. */
  parts: CountryParts | null;
  /** The Country field as a whole. */
  countryOn: boolean;
  /** Its parts switched off before. */
  off: Set<string>;
  /** Every field the design can have, in the form's order. */
  fields: FormField[];
  /** Ticked paths. */
  on: Set<string>;
}

/** What the dialog opens with: the last choice, else everything a fan needs. */
export function publishSeed(
  design: Design,
  own: readonly OwnName[] = [],
): PublishSeed {
  const chosen = design.country;
  const recognised = recogniseCountry(design, own);
  // Ours say what they fill, and the rules would take a two-digit result for
  // a place in the running order.
  const parts =
    chosen?.kind === 'one' && chosen.words
      ? countryPartsOf(design, own)
      : recognised ?? (chosen && chosen.kind !== 'off' ? chosen : null);
  const off = new Set<string>();

  if (parts && chosen && chosen.kind !== 'off') {
    if (parts.kind === 'one' && chosen.kind === 'one') {
      const kept = partsFound(chosen);

      partsFound(parts)
        .filter((part) => !kept.includes(part))
        .forEach((part) => off.add(part));
    } else if (parts.kind !== 'one' && chosen.kind !== 'one') {
      const kept = new Set(chosen.slots.map((s) => s.flag));

      parts.slots.forEach(({ flag }, i) => {
        if (!kept.has(flag)) off.add(String(i));
      });
    }
  }
  const everything: Design = {
    ...design,
    fieldsFinal: undefined,
    templateFields: templateFieldCandidates(design)
      .flatMap((g) => g.items)
      .map((c) => ({
        path: c.path,
        label:
          design.templateFields?.find((f) => f.path === c.path)?.label ??
          c.elementLabel ??
          ' ',
      })),
  };

  return {
    parts,
    countryOn: chosen?.kind !== 'off',
    off,
    fields: formFieldsOf(everything),
    on: new Set(formFieldsOf(design).map((f) => f.path)),
  };
}

/** What goes into the document. */
export function publishedForm(
  seed: Pick<PublishSeed, 'parts' | 'countryOn' | 'off' | 'fields' | 'on'>,
  /** Path → the label to store. */
  labelOf: (field: FormField) => string,
): Pick<Design, 'templateFields' | 'country' | 'fieldsFinal'> {
  const country =
    seed.parts && seed.countryOn ? withoutParts(seed.parts, seed.off) : null;
  const recognised = new Set(
    seed.parts && seed.countryOn ? elementsOf(seed.parts) : [],
  );
  const filled = new Set(country ? elementsOf(country) : []);
  const templateFields: TemplateField[] = seed.fields
    // Older app versions know no Country field: they offer its flag and texts
    // one by one. This version shows them under Country instead.
    .filter((f) =>
      recognised.has(f.elementId ?? '')
        ? filled.has(f.elementId ?? '')
        : seed.on.has(f.path),
    )
    .map((f) => ({ path: f.path, label: labelOf(f) || ' ' }));

  return {
    templateFields,
    country: country ?? (seed.parts ? { kind: 'off' } : undefined),
    fieldsFinal: true,
  };
}
