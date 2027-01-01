import { contest } from './contest';
import { news } from './news';
import type { OwnDesign } from './types';

/** Our designs, in the order fans see them. */
export const OWN_DESIGNS: readonly OwnDesign[] = [news, contest];

export const getOwnDesign = (id: string): OwnDesign | undefined =>
  OWN_DESIGNS.find((d) => d.id === id);
