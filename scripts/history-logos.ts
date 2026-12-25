/**
 * History's logos (docs/history.md, .scratch/history/spec.md §2, §10), from
 * the Unofficial Eurovision Song Contest Dataset's images/logos/ (the EBU's
 * artwork, credited in History's footer):
 *
 * - WebP copies in two sizes for R2: `s/<series>-<year>.webp` (shelves and
 *   search, fits 320×240) and `l/<series>-<year>.webp` (headers and the
 *   latest edition, fits 640×640), never enlarged. Upload the folder to the
 *   CDN's `history/logos/` (NEXT_PUBLIC_HISTORY_LOGOS_URL overrides it).
 * - src/history/logoBacking.generated.ts: which logos get a light backing
 *   (`needsLogoBacking`) and a version that changes with the files, so a
 *   re-upload isn't hidden by caches.
 *
 * Run: yarn history:logos <dataset> [--out <folder>]
 *   <dataset> is the dataset's root (the folder with data/ and images/).
 *   The WebPs go to <tmp>/douzepoints-history-logos unless --out says.
 */
import { createHash } from 'crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'fs';
import os from 'os';
import path from 'path';

import sharp from 'sharp';

import { measureLogo, needsLogoBacking } from '../src/history/logoBacking';

const root = path.join(__dirname, '..');
const generatedFile = path.join(
  root,
  'src',
  'history',
  'logoBacking.generated.ts',
);

const args = process.argv.slice(2);
const outFlag = args.indexOf('--out');
const outDir =
  outFlag >= 0
    ? path.resolve(args[outFlag + 1])
    : path.join(os.tmpdir(), 'douzepoints-history-logos');
const datasetDir = args.find(
  (arg, i) => !arg.startsWith('--') && args[i - 1] !== '--out',
);
const logosDir = datasetDir ? path.join(datasetDir, 'images', 'logos') : '';

if (!datasetDir || !existsSync(path.join(logosDir, 'senior'))) {
  console.error(
    'Usage: yarn history:logos <dataset> [--out <folder>] (the folder with images/logos/)',
  );
  process.exit(1);
}

const SERIES = [
  ['esc', 'senior'],
  ['jesc', 'junior'],
] as const;

const SIZES = [
  ['s', 320, 240, 82],
  ['l', 640, 640, 85],
] as const;

/** The size logos are measured at (the backing rule was tuned on it). */
const MEASURE_SIZE = 96;

const main = async () => {
  const backing: Record<string, number[]> = { esc: [], jesc: [] };
  const hash = createHash('sha256');
  let count = 0;

  for (const [size] of SIZES)
    mkdirSync(path.join(outDir, size), { recursive: true });

  for (const [series, folder] of SERIES) {
    const files = readdirSync(path.join(logosDir, folder))
      .filter((name) => /^\d{4}\.png$/.test(name))
      .sort();

    for (const name of files) {
      const year = Number(name.slice(0, 4));
      const file = path.join(logosDir, folder, name);
      const input = readFileSync(file);

      hash.update(`${series}-${year}:`).update(input);

      for (const [size, width, height, quality] of SIZES) {
        await sharp(input)
          .resize(width, height, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality, alphaQuality: 90 })
          .toFile(path.join(outDir, size, `${series}-${year}.webp`));
      }

      const { data } = await sharp(input)
        .ensureAlpha()
        .resize(MEASURE_SIZE, MEASURE_SIZE, { fit: 'inside' })
        .raw()
        .toBuffer({ resolveWithObject: true });

      if (needsLogoBacking(measureLogo(data))) backing[series].push(year);
      count += 1;
    }
  }

  const version = hash.digest('hex').slice(0, 10);
  // Twelve years a line, the way Prettier leaves it.
  const list = (years: number[]) => {
    if (!years.length) return '[]';
    const lines: string[] = [];

    for (let i = 0; i < years.length; i += 12) {
      lines.push(`    ${years.slice(i, i + 12).join(', ')},`);
    }

    return `[\n${lines.join('\n')}\n  ]`;
  };
  const source = `// Written by \`yarn history:logos\` (scripts/history-logos.ts). Don't edit.
import type { EditionSeries } from './editionsData';

/** Changes with the logo files: a cache-busting query on their URLs. */
export const LOGOS_VERSION = '${version}';

/** Logos that get a light backing (\`needsLogoBacking\`), by series. */
export const LOGO_BACKING: Record<EditionSeries, readonly number[]> = {
  esc: ${list(backing.esc)},
  jesc: ${list(backing.jesc)},
};
`;
  const before = existsSync(generatedFile)
    ? readFileSync(generatedFile, 'utf8')
    : null;

  if (source !== before) writeFileSync(generatedFile, source);

  console.log(`${count} logos → ${outDir} (s/ and l/).`);
  console.log(
    `Backing for ${backing.esc.length + backing.jesc.length}: ${[
      ...backing.esc.map((y) => `esc ${y}`),
      ...backing.jesc.map((y) => `jesc ${y}`),
    ].join(', ')}.`,
  );
  console.log(
    source !== before
      ? 'Updated src/history/logoBacking.generated.ts. Upload the folder to R2 (history/logos/).'
      : 'Backing list unchanged.',
  );
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
