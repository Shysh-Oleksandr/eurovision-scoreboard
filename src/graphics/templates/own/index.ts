import { contest } from './contest';
import { myTop10 } from './myTop10';
import { news } from './news';
import { nfLineup } from './nfLineup';
import { participants, status } from './participants';
import { qualifiers } from './qualifiers';
import { resultsList } from './resultsList';
import type { OwnDesign } from './types';

/** Our designs, in the order fans see them. */
export const OWN_DESIGNS: readonly OwnDesign[] = [
  news,
  participants,
  status,
  qualifiers,
  resultsList,
  myTop10,
  nfLineup,
  contest,
];

export const getOwnDesign = (id: string): OwnDesign | undefined =>
  OWN_DESIGNS.find((d) => d.id === id);
