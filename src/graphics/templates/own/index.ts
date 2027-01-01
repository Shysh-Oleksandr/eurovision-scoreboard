import { contest } from './contest';
import { hosts } from './hosts';
import { myTop10 } from './myTop10';
import { news } from './news';
import { nfLineup } from './nfLineup';
import { participants, status } from './participants';
import { qualifiers } from './qualifiers';
import { recap } from './recap';
import { resultsList } from './resultsList';
import { song } from './song';
import type { OwnDesign } from './types';
import { winner } from './winner';

/** Our designs, in the order fans see them. */
export const OWN_DESIGNS: readonly OwnDesign[] = [
  news,
  winner,
  song,
  recap,
  participants,
  status,
  qualifiers,
  resultsList,
  myTop10,
  nfLineup,
  contest,
  hosts,
].map((own) => ({
  ...own,
  // Copies remember where they came from.
  build: (input) => ({ ...own.build(input), madeFrom: { starter: own.id } }),
}));

export const getOwnDesign = (id: string): OwnDesign | undefined =>
  OWN_DESIGNS.find((d) => d.id === id);
