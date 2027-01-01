import { EMPTY_PHOTO } from '../../model/assetRefs';
import type { OwnInput } from '../../templates/own/types';

const TYPED = /^el\.(points|song|artist|name-\d)\.text$/;
const PHOTO = /^el\.(photo[\w-]*)\.src$/;

/** What the typed values change in how ours are built. */
export type OwnValues = Pick<OwnInput, 'photos' | 'typed' | 'lists'>;

export const readValues = (values: ReadonlyMap<string, unknown>): OwnValues => {
  const photos: Record<string, string> = {};
  const typed: Record<string, string> = {};

  values.forEach((value, path) => {
    const id = PHOTO.exec(path)?.[1];

    if (id && typeof value === 'string' && value !== EMPTY_PHOTO) {
      photos[id] = value;
    }
    const textId = TYPED.exec(path)?.[1];

    if (textId) typed[textId] = String(value ?? '');
  });

  return {
    photos,
    typed,
    lists: {
      statuses: values.get('el.who.statuses') as OwnInput['lists']['statuses'],
      extra: values.get('el.who.extra') as OwnInput['lists']['extra'],
    },
  };
};
