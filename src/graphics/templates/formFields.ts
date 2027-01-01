import { Design, DesignElement, walkElements } from '../model/design';
import { findElement } from '../model/elements';

import { isAutoElementName, isAutoFieldLabel } from './autoNames';
import { inReadingOrder } from './countryParts';
import {
  FieldCandidate,
  FieldControl,
  getFieldValue,
  templateFieldCandidates,
} from './fields';

/**
 * The form of a design's page (docs/graphics-studio.md §9): which fields it
 * has, what each is called and their order. Worked out from the document when
 * it opens, never saved. `templates/fields.ts` stays the one place that knows
 * what can be a field and how to read and write it.
 */

export type FormFieldGroup =
  | 'list'
  | 'photo'
  | 'flag'
  | 'text'
  | 'data'
  | 'size'
  | 'other';

export interface FormField {
  path: string;
  /** The element it belongs to; none for the design's own (data, size…). */
  elementId?: string;
  group: FormFieldGroup;
  control: FieldControl;
  /** A name its maker typed. Without one a text shows its words instead. */
  name?: string;
  /** i18n key under `graphics.fields`, for the fields that have one. */
  labelKey?: string;
  /** What the maker saved. */
  saved: unknown;
}

const elementIdOf = (path: string) =>
  path.startsWith('el.') ? path.split('.')[1] : undefined;

const groupOf = (control: FieldControl): FormFieldGroup => {
  switch (control.kind) {
    case 'statuses':
    case 'rank':
      return 'list';
    case 'image':
      return 'photo';
    case 'country':
      return 'flag';
    case 'text':
      return 'text';
    case 'data':
      return 'data';
    case 'size':
      return 'size';
    default:
      return 'other';
  }
};

const ORDER: FormFieldGroup[] = [
  'list',
  'photo',
  'flag',
  'text',
  'data',
  'size',
  'other',
];

const squash = (text: string) => text.replace(/\s+/g, ' ').trim();

/**
 * The label as a name its maker typed, else undefined: the app's own names,
 * and a text's own words (the default for an element without a name).
 */
const typedName = (
  label: string,
  candidate: FieldCandidate,
  el: DesignElement | undefined,
): string | undefined => {
  if (candidate.labelKey) {
    // "Data source" in the maker's language: shown in the reader's instead.
    return isAutoFieldLabel(label) ? undefined : label.trim();
  }
  if (isAutoElementName(label)) return undefined;
  if (el?.type === 'text' && squash(el.text).startsWith(squash(label))) {
    return undefined;
  }

  return label.trim();
};

/** Flags and pictures used to be off by default, so nobody left them out. */
const isAddition = ({ control }: FieldCandidate) =>
  control.kind === 'image' || control.kind === 'country';

/**
 * The fields of a design as its maker saved it.
 *
 * - `fieldsFinal` (the maker saw them all when publishing): exactly those.
 * - Fields, but published before flags and pictures were on by default: those,
 *   and every flag and picture. A text left out stays out.
 * - None at all: the defaults.
 */
export function formFieldsOf(design: Design): FormField[] {
  const hidden = new Set<string>();

  walkElements(design.elements, (el) => {
    if (el.hidden) hidden.add(el.id);
  });
  const candidates = templateFieldCandidates(design).flatMap((g) => g.items);
  const own = design.templateFields ?? [];
  const labels = new Map(own.map((f) => [f.path, f.label]));
  const isOffered = (c: FieldCandidate) => {
    if (labels.has(c.path)) return true;
    if (design.fieldsFinal) return false;
    if (hidden.has(elementIdOf(c.path) ?? '')) return false;

    return own.length ? isAddition(c) : c.defaultOn;
  };
  const fields = candidates.filter(isOffered).map((c): FormField => {
    const elementId = elementIdOf(c.path);
    const el = elementId
      ? findElement(design.elements, elementId)?.el
      : undefined;
    const name = typedName(labels.get(c.path) ?? c.elementLabel ?? '', c, el);

    return {
      path: c.path,
      ...(elementId ? { elementId } : {}),
      group: groupOf(c.control),
      control: c.control,
      ...(name ? { name } : {}),
      ...(c.labelKey ? { labelKey: c.labelKey } : {}),
      saved: getFieldValue(design, c.path),
    };
  });
  const boxOf = (f: FormField) => {
    const el = findElement(design.elements, f.elementId ?? '')?.el;

    return { field: f, x: el?.x ?? 0, y: el?.y ?? 0, w: el?.w, h: el?.h };
  };

  return ORDER.flatMap((group) => {
    const inGroup = fields.filter((f) => f.group === group);

    return inGroup.every((f) => f.elementId)
      ? inReadingOrder(inGroup.map(boxOf)).map((b) => b.field)
      : inGroup;
  });
}
