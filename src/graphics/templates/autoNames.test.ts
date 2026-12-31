import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  AUTO_ELEMENT_NAMES,
  AUTO_FIELD_LABELS,
  isAutoElementName,
  isUntitled,
  UNTITLED_NAMES,
} from './autoNames';
import { EDITOR_TEMPLATES } from './editor';
import { templateFieldCandidates } from './fields';

const dir = path.join(process.cwd(), 'messages');
const catalogs = readdirSync(dir).map(
  (file) =>
    [file, JSON.parse(readFileSync(path.join(dir, file), 'utf8'))] as const,
);
const untitledIn = (node: unknown): string[] =>
  node && typeof node === 'object'
    ? Object.entries(node).flatMap(([key, value]) =>
        key === 'untitled' && typeof value === 'string'
          ? [value]
          : untitledIn(value),
      )
    : [];

const FIELD_KEYS = [
  'dataSource',
  'size',
  'columns',
  'rowSize',
  'rowLimit',
  'tableType',
  'voteType',
  'backgroundOpacity',
  'flags',
];

describe.each(catalogs)('the app’s own names in %s', (_, messages) => {
  it('are all known', () => {
    const { add, fields } = messages.graphics;

    FIELD_KEYS.forEach((key) =>
      expect(AUTO_FIELD_LABELS).toContain(fields[key]),
    );

    ['text', 'image', 'shape', 'flag'].forEach((type) =>
      expect(AUTO_ELEMENT_NAMES).toContain(add[type].name),
    );
    expect(
      untitledIn(messages.graphics).filter((n) => !UNTITLED_NAMES.includes(n)),
    ).toEqual([]);
    expect(untitledIn(messages.graphics)).not.toHaveLength(0);
  });
});

describe('names nobody typed', () => {
  it('cover every field the starters can have', () => {
    const keys = EDITOR_TEMPLATES.flatMap((t) =>
      templateFieldCandidates(t.build({ title: 'A', subtitle: 'B' })),
    ).flatMap((g) => g.items.flatMap((c) => c.labelKey ?? []));

    expect(keys.filter((key) => !FIELD_KEYS.includes(key))).toEqual([]);
  });

  it('are the defaults and their copies', () => {
    ['Text', 'text ', 'Text copy copy', 'Title copy', 'Εικόνα', ''].forEach(
      (name) => expect(isAutoElementName(name)).toBe(true),
    );
    ['Title', 'Host city', 'Copyright'].forEach((name) =>
      expect(isAutoElementName(name)).toBe(false),
    );
  });

  it('untitled designs, in any language', () => {
    ['Untitled design', ' UNTITLED DESIGN', 'Diseño sin título', ''].forEach(
      (name) => expect(isUntitled(name)).toBe(true),
    );
    expect(isUntitled('Untitled design 2')).toBe(false);
  });
});
