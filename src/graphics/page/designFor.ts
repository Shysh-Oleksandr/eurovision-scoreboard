import type {
  Design,
  OneCountryParts,
  SlotCountryParts,
} from '../model/design';
import type { OwnName } from '../templates/countryNames';
import {
  applyCountryFill,
  fillCountry,
  FillEntry,
  fillSlots,
} from '../templates/countryParts';
import { applyTemplateField } from '../templates/fields';
import type { OwnChoices, OwnDesign, OwnInput } from '../templates/own/types';

import { readValues } from './own/readValues';

/**
 * The one place that turns an entry into the design that's drawn
 * (docs/graphics-studio.md §9, §16): for a single picture on a design's page,
 * and for each picture when they're all made.
 */

/** What the page's choices leave open: who it's about and what was typed. */
export type OwnBuildInput = Omit<
  OwnInput,
  'entry' | 'photos' | 'typed' | 'lists'
>;

export type DesignSource =
  /** One of ours: built again with every choice. */
  | { kind: 'own'; own: OwnDesign; input: OwnBuildInput }
  /** A fan's: as it was saved, filled in. */
  | {
      kind: 'saved';
      design: Design;
      /** What an entry fills in it; null when it isn't about one. */
      country: OneCountryParts | null;
      /** The contest's own names, to find them in its texts. */
      names: readonly OwnName[];
    };

/** Field path → what's there now, in the order it was changed. */
export type FieldValues = ReadonlyMap<string, unknown>;

/** The design before anything typed: what the form's fields were. */
export function baseFor(
  source: DesignSource,
  entry: FillEntry | null,
  values: FieldValues,
  choices?: Partial<OwnChoices>,
): Design {
  if (source.kind === 'saved') return source.design;
  const { own, input } = source;

  return own.build({
    ...input,
    ...(choices ? { choices: { ...input.choices, ...choices } } : {}),
    entry,
    ...readValues(values),
  });
}

/**
 * `base` with the entry filled in and the changes on top: the entry goes in
 * first, so what's typed after it wins. `entry` is null while a fan's design
 * shows its maker's own country.
 */
export function fillDesign(
  source: DesignSource,
  base: Design,
  entry: FillEntry | null,
  values: FieldValues,
  slots?: {
    parts: SlotCountryParts;
    entries: readonly (FillEntry | null)[];
  } | null,
): Design {
  let out = base;

  // Ours are built for the entry already.
  if (entry && source.kind === 'saved' && source.country) {
    out = applyCountryFill(
      out,
      fillCountry(out, source.country, entry, source.names),
    );
  }
  if (slots) {
    out = applyCountryFill(out, fillSlots(out, slots.parts, slots.entries));
  }
  values.forEach((value, path) => {
    out = applyTemplateField(out, path, value);
  });

  return out;
}

/** The picture of an entry, with its own changes over the shared ones. */
export function designFor(
  source: DesignSource,
  entry: FillEntry | null,
  values: FieldValues,
  choices?: Partial<OwnChoices>,
): { base: Design; design: Design } {
  const base = baseFor(source, entry, values, choices);

  return { base, design: fillDesign(source, base, entry, values) };
}
