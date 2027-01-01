import { Design, walkElements } from '../model/design';
import { filledTexts } from '../templates/countryParts';
import type { FormField } from '../templates/formFields';

import type { OneCountryField, SlotCountryField } from './DesignForm';
import type { PictureTarget } from './PictureTargets';

/** The words a target is called by, in the page's language. */
export interface TargetNames {
  country: string;
  flag: string;
  photo: string;
  text: string;
}

/**
 * What can be pressed in the picture: every text, flag and photo with a
 * field, in the order they're painted, so the top one gets the press.
 */
export function pictureTargets(
  design: Design,
  fields: readonly FormField[],
  country: OneCountryField | undefined,
  slots: SlotCountryField | undefined,
  names: TargetNames,
): PictureTarget[] {
  const fieldOf = new Map<string, string>();

  fields.forEach((f) => {
    if (f.elementId && ['text', 'flag', 'photo'].includes(f.group)) {
      fieldOf.set(f.elementId, f.path);
    }
  });
  if (country) {
    const { parts } = country;

    [...(parts.flags ?? []), ...(parts.picture ? [parts.picture] : [])].forEach(
      (id) => fieldOf.set(id, 'country'),
    );
    filledTexts(parts).forEach((id) => fieldOf.set(id, `el.${id}.text`));
  }
  slots?.parts.slots.forEach(({ flag, name }, i) => {
    const isList = slots.parts.kind === 'list';

    fieldOf.set(flag, isList ? 'countries' : `country-${i}`);
    if (name) fieldOf.set(name, isList ? 'countries' : `el.${name}.text`);
  });
  const targets: PictureTarget[] = [];

  walkElements(design.elements, (el) => {
    const field = fieldOf.get(el.id);

    if (!field || el.hidden) return;
    targets.push({
      elementId: el.id,
      field,
      label:
        el.type === 'text'
          ? el.text.trim() || names.text
          : field.startsWith('countr')
          ? names.country
          : el.type === 'flag'
          ? names.flag
          : names.photo,
    });
  });

  return targets;
}
