import { useMemo, useRef } from 'react';

import { walkElements } from '../../model/design';
import { formFieldsOf, FormField } from '../../templates/formFields';
import type { OwnInput, OwnLabel } from '../../templates/own/types';

import type { OwnPage } from './useOwnDesign';

/** What a design of ours has for its form, besides its choices. */
export function ownFields(
  { own, design, choices }: OwnPage,
  labelOf: (label: OwnLabel) => string,
): FormField[] {
  const places = own.photos?.(choices) ?? [];
  const photos = places.map(
    (id): FormField => ({
      path: `el.${id}.src`,
      elementId: id,
      group: 'photo',
      control: { kind: 'image' },
      saved: undefined,
    }),
  );
  // Its texts in the order they're written in the design, which is the order
  // they're read in: inside a stack they have no places to sort by.
  const order = new Map<string, number>();

  walkElements(design.elements, (el) => order.set(el.id, order.size));
  const placeOf = (f: FormField) => order.get(f.elementId ?? '') ?? order.size;
  const rest = formFieldsOf(design)
    .filter((f) => f.group === 'text' || f.group === 'data')
    .sort((a, b) => placeOf(a) - placeOf(b))
    .map((f): FormField => {
      const label = own.labels?.[f.elementId ?? ''];

      return label ? { ...f, name: labelOf(label) } : f;
    });

  return [...photos, ...rest];
}

const PHOTO = /^el\.(photo[\w-]*)\.src$/;

/** The pictures among the typed values, the same object while they are. */
export function usePhotos(
  values: ReadonlyMap<string, unknown>,
): OwnInput['photos'] {
  const last = useRef<Record<string, string>>({});

  return useMemo(() => {
    const next: Record<string, string> = {};

    values.forEach((value, path) => {
      const id = PHOTO.exec(path)?.[1];

      if (id && typeof value === 'string') next[id] = value;
    });
    if (JSON.stringify(next) !== JSON.stringify(last.current)) {
      last.current = next;
    }

    return last.current;
  }, [values]);
}
