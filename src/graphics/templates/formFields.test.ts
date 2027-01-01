import { describe, expect, it } from 'vitest';

import { Design, parseDesign } from '../model/design';

import { EDITOR_TEMPLATES } from './editor';
import { formFieldsOf } from './formFields';

const design = (elements: object[], over = {}): Design =>
  parseDesign({
    id: 'd',
    name: 'Design',
    version: 1,
    canvas: {
      width: 1000,
      height: 1000,
      background: [{ kind: 'theme-bg' }],
    },
    data: { source: 'live' },
    elements,
    ...over,
  });
const text = (id: string, value: string, over = {}) => ({
  id,
  type: 'text',
  text: value,
  fontSize: 40,
  h: 40,
  ...over,
});
const base = [
  text('b', 'Second', { y: 300, name: 'Text' }),
  text('a', 'First', { y: 100, name: 'Text copy copy' }),
  { id: 'photo', type: 'image', src: 'asset:1', y: 500 },
  { id: 'flag', type: 'flag', countryCode: 'GR', y: 700 },
  { id: 'off', type: 'flag', countryCode: 'FR', hidden: true },
];
const paths = (d: Design) => formFieldsOf(d).map((f) => f.path);

describe('which fields a design has', () => {
  it('none saved: pictures, flags and texts, from top to bottom', () => {
    expect(paths(design(base))).toEqual([
      'el.photo.src',
      'el.flag.countryCode',
      'el.a.text',
      'el.b.text',
    ]);
  });

  it('some saved: those, and the flags and pictures nobody was offered', () => {
    expect(
      paths(
        design(base, {
          templateFields: [{ path: 'el.b.text', label: 'Text' }],
        }),
      ),
    ).toEqual(['el.photo.src', 'el.flag.countryCode', 'el.b.text']);
  });

  it('final: exactly those', () => {
    expect(
      paths(
        design(base, {
          templateFields: [{ path: 'el.b.text', label: 'Text' }],
          fieldsFinal: true,
        }),
      ),
    ).toEqual(['el.b.text']);
    expect(paths(design(base, { fieldsFinal: true }))).toEqual([]);
  });

  it('the data source only when something reads it', () => {
    const templateFields = [{ path: 'data', label: 'Data source' }];

    expect(paths(design(base, { templateFields }))).not.toContain('data');
    expect(
      paths(
        design([...base, { id: 's', type: 'scoreboard' }], { templateFields }),
      ),
    ).toContain('data');
  });

  it('every starter keeps its own', () => {
    EDITOR_TEMPLATES.forEach((template) => {
      const built = parseDesign(template.build({ title: 'A', subtitle: 'B' }));

      (built.templateFields ?? []).forEach((f) =>
        expect(paths(built)).toContain(f.path),
      );
    });
  });
});

describe('what they’re called', () => {
  const nameOf = (label: string, value = 'Vote now') =>
    formFieldsOf(
      design([text('t', value)], {
        templateFields: [{ path: 'el.t.text', label }],
      }),
    )[0].name;

  it('only what the maker typed', () => {
    expect(nameOf('Text')).toBeUndefined();
    expect(nameOf('Текст copy')).toBeUndefined();
    expect(nameOf('Vote now')).toBeUndefined();
    expect(nameOf('A very long line', 'A very long  line\nof text')).toBe(
      undefined,
    );
    expect(nameOf('Host city')).toBe('Host city');
  });

  it('the design’s own fields by their key, in the reader’s language', () => {
    const [field] = formFieldsOf(
      design([{ id: 's', type: 'scoreboard' }], {
        templateFields: [{ path: 'data', label: 'Fuente de datos' }],
      }),
    );

    expect(field).toMatchObject({ labelKey: 'dataSource', group: 'data' });
    expect(field.name).toBeUndefined();
  });
});
