// Reads the tables of .scratch/user-requests/requests.md. Paths are resolved
// from this file, so the scripts run from any directory.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const FOLDER = path.resolve(here, '../../../../.scratch/user-requests');
export const REQUESTS = path.join(FOLDER, 'requests.md');
export const ARCHIVE = path.join(FOLDER, 'archive.md');

/** The `#123` numbers in a piece of text, in order, without repeats. */
export const issueNumbers = (text = '') => [
  ...new Set([...text.matchAll(/#(\d+)\b/g)].map((m) => Number(m[1]))),
];

/** The `D123` numbers of GitHub discussions, in order, without repeats. */
export const discussionNumbers = (text = '') => [
  ...new Set([...text.matchAll(/\bD(\d+)\b/g)].map((m) => Number(m[1]))),
];

/** People in a People cell: "Matt 21.8, Bilal 24.10 and 1.11 (twice, even)". */
export const people = (cell = '') =>
  cell
    .split(/,\s*(?![^()]*\))/)
    .map((part) => part.trim())
    .filter((part) => part && part !== '–');

/** Upvotes and "me too" replies noted beside a person: "Ana 3.5 (D166, +2)". */
export const extraVotes = (cell = '') =>
  [...cell.matchAll(/\+(\d+)(?=[,)])/g)].reduce((sum, m) => sum + +m[1], 0);

/** Every table row as `{ section, line, cells: { [header]: text } }`. */
export function readTables(markdown) {
  const rows = [];
  let section = '';
  let headers = null;

  markdown.split('\n').forEach((text, index) => {
    const heading = text.match(/^#{2,3} (.+)$/);

    if (heading) section = heading[1].trim();
    if (!text.startsWith('|')) {
      headers = null;

      return;
    }
    const values = text
      .replace(/^\||\|\s*$/g, '')
      .split(/(?<!\\)\|/)
      .map((value) => value.trim());

    if (!headers) headers = values;
    else if (!values.every((value) => /^:?-+:?$/.test(value))) {
      rows.push({
        section,
        line: index + 1,
        columns: values.length === headers.length,
        cells: Object.fromEntries(headers.map((h, i) => [h, values[i] ?? ''])),
      });
    }
  });

  return rows;
}
