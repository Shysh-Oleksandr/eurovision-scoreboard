import { useMemo, useRef } from 'react';

import { walkElements } from '../../model/design';
import { formFieldsOf, FormField } from '../../templates/formFields';
import type { OwnLabel } from '../../templates/own/types';

import { OwnValues, readValues } from './readValues';
import type { OwnPage } from './useOwnDesign';

/** "name-2" → 2. */
const numberOf = (id: string) => Number(/\d+$/.exec(id)?.[0] ?? 1);

/** What a design of ours has for its form, besides its choices. */
export function ownFields(
  { own, design, choices }: OwnPage,
  labelOf: (label: OwnLabel | 'photo', n: number) => string,
): FormField[] {
  const places = own.photos?.(choices) ?? [];
  const photos = places.map(
    (id): FormField => ({
      path: `el.${id}.src`,
      elementId: id,
      group: 'photo',
      control: { kind: 'image' },
      saved: undefined,
      ...(places.length > 1 ? { name: labelOf('photo', numberOf(id)) } : {}),
    }),
  );
  // Its texts in the order they're written in the design, which is the order
  // they're read in: inside a stack they have no places to sort by.
  const order = new Map<string, number>();

  walkElements(design.elements, (el) => order.set(el.id, order.size));
  const placeOf = (f: FormField) => order.get(f.elementId ?? '') ?? order.size;
  const rest = formFieldsOf(design)
    .filter(
      ({ group }) =>
        group === 'list' ||
        group === 'text' ||
        (group === 'data' && own.hasData),
    )
    .sort((a, b) => placeOf(a) - placeOf(b))
    .map((f): FormField => {
      const label = own.labels?.[f.elementId ?? ''];

      return label
        ? { ...f, name: labelOf(label, numberOf(f.elementId ?? '')) }
        : f;
    });

  return [...photos, ...rest];
}

/** The pictures and lists among them, the same object while they are. */
export function useOwnValues(values: ReadonlyMap<string, unknown>): OwnValues {
  const last = useRef<OwnValues>({ photos: {}, typed: {}, lists: {} });

  return useMemo(() => {
    const next = readValues(values);

    if (JSON.stringify(next) !== JSON.stringify(last.current)) {
      last.current = next;
    }

    return last.current;
  }, [values]);
}
