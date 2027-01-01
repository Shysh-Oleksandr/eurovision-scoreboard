import type { Design } from '../../model/design';
import type { DesignKind } from '../designKind';

import type { OwnDesign } from './types';

import { getOwnDesign } from '.';

/** Ours that a copy came from; undefined for everything else. */
export const originOf = (design: Design): OwnDesign | undefined =>
  design.madeFrom ? getOwnDesign(design.madeFrom.starter) : undefined;

/** A copy's type is its original's, whatever its words suggest. */
export const kindOfCopy = (design: Design): DesignKind | undefined =>
  originOf(design)?.kind;

/** What publishing adds and a new name aren't changes to the design. */
const contentOf = (design: Design) =>
  JSON.stringify({
    ...design,
    name: undefined,
    templateFields: undefined,
    country: undefined,
    fieldsFinal: undefined,
  });

/**
 * Nobody changed it in the editor: still our design, filled in. `opened` is
 * the document as the editor got it, absent before the first change.
 */
export const isStillOurs = (design: Design, opened?: Design): boolean =>
  !!originOf(design) &&
  !design.madeFrom?.isChanged &&
  (!opened || contentOf(opened) === contentOf(design));

/** Remembers a change for when it's opened again. */
export const withChange = (design: Design, opened?: Design): Design =>
  design.madeFrom && !design.madeFrom.isChanged && !isStillOurs(design, opened)
    ? { ...design, madeFrom: { ...design.madeFrom, isChanged: true } }
    : design;
