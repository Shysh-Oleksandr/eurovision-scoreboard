/**
 * Each edition's logo for the scoreboard, the contest card and the contest
 * picker (docs/edition-logos.md), from the Unofficial Eurovision Song
 * Contest Dataset's images/logos/ (the EBU's artwork).
 *
 * Unlike History's (`yarn history:logos`), these are fitted for small
 * sizes: most files are white boxes or whole pictures that can't be read at
 * 46px. White and empty margins go, and pictures and tall logos are cropped
 * to their symbol (`CROPS`).
 *
 * - WebP in two sizes for R2: `l/<series>-<year>.webp` (headers and cards)
 *   and `s/…` (the picker). Upload the folder to the CDN's `editions/logos/`
 *   (NEXT_PUBLIC_EDITION_LOGOS_URL overrides it).
 * - src/editionLogos/logos.generated.ts: each one's proportions, backing and
 *   corners, and a version that changes with the files.
 *
 * Run: yarn edition-logos <dataset> [--out <folder>]
 *   <dataset> is the dataset's root (the folder with data/ and images/).
 *
 * A new edition: look at its file and add a line to CROPS if its symbol is
 * small in it.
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

type Key = `${'esc' | 'jesc'}-${number}`;
/** Left, top, width, height, as shares of the picture. */
type Crop = readonly [number, number, number, number];

/**
 * Where the symbol is, picked by hand. For a cut-out logo (transparent
 * background) the shares are of the drawing, its empty margins already off.
 */
const CROPS: Partial<Record<Key, Crop>> = {
  'esc-2006': [0, 0, 1, 0.5],
  'esc-2008': [0.1, 0.01, 0.42, 0.98],
  'esc-2009': [0, 0, 1, 0.46],
  'esc-2011': [0.12, 0.09, 0.76, 0.53],
  'esc-2012': [0, 0, 1, 0.52],
  'esc-2013': [0, 0, 1, 0.76],
  'esc-2015': [0.26, 0.03, 0.48, 0.93],
  'esc-2016': [0.305, 0.1, 0.39, 0.78],
  'esc-2017': [0, 0, 1, 0.7],
  'esc-2018': [0.22, 0, 0.78, 0.52],
  'esc-2019': [0.08, 0.07, 0.47, 0.83],
  'esc-2020': [0, 0.08, 1, 0.62],
  'esc-2021': [0.42, 0, 0.58, 1],
  'esc-2022': [0.43, 0.02, 0.5, 0.96],
  'esc-2023': [0.3, 0.165, 0.44, 0.7],
  'esc-2025': [0.24, 0.35, 0.52, 0.38],
  'esc-2026': [0.1, 0.26, 0.37, 0.5],
  'jesc-2016': [0.27, 0.02, 0.42, 0.54],
  'jesc-2017': [0.5, 0.06, 0.5, 0.89],
  'jesc-2018': [0.07, 0.03, 0.5, 0.95],
  'jesc-2019': [0.4, 0.04, 0.4, 0.62],
  'jesc-2020': [0.345, 0.02, 0.285, 0.58],
  'jesc-2021': [0.47, 0.03, 0.42, 0.83],
  'jesc-2022': [0, 0.4, 0.36, 0.6],
  'jesc-2023': [0.29, 0.18, 0.42, 0.66],
  'jesc-2024': [0.08, 0.02, 0.46, 0.88],
  'jesc-2025': [0.34, 0.32, 0.32, 0.33],
};

/** Where the measured backing isn't the better one. */
const BACKING: Partial<Record<Key, boolean>> = {
  // Some of their words are too dark for a dark theme.
  'esc-1993': true,
  'esc-1998': true,
  'esc-2003': true,
  // Bright enough by themselves.
  'esc-2013': false,
  'esc-2014': false,
};

const SERIES = [
  ['esc', 'senior'],
  ['jesc', 'junior'],
] as const;

const SIZES = [
  // The largest place is 180 × 88 (the qualifiers).
  ['l', 480, 220, 82],
  // The largest is 60 × 28 (the picker's Latest tiles).
  ['s', 120, 72, 84],
] as const;

/** The size logos are measured at (the backing rule was tuned on it). */
const MEASURE_SIZE = 96;
/** Pixels fainter than this are empty margin. */
const VISIBLE_ALPHA = 8;
/** From this level on, all three channels count as white paper. */
const PAPER = 235;
const PURE_PAPER = 244;

const root = path.join(__dirname, '..');
const generatedFile = path.join(
  root,
  'src',
  'editionLogos',
  'logos.generated.ts',
);
const args = process.argv.slice(2);
const outFlag = args.indexOf('--out');
const outDir =
  outFlag >= 0
    ? path.resolve(args[outFlag + 1])
    : path.join(os.tmpdir(), 'douzepoints-edition-logos');
const datasetDir = args.find(
  (arg, i) => !arg.startsWith('--') && args[i - 1] !== '--out',
);
const logosDir = datasetDir ? path.join(datasetDir, 'images', 'logos') : '';

if (!datasetDir || !existsSync(path.join(logosDir, 'senior'))) {
  console.error(
    'Usage: yarn edition-logos <dataset> [--out <folder>] (the folder with images/logos/)',
  );
  process.exit(1);
}

interface Pixels {
  data: Buffer;
  width: number;
  height: number;
}

const read = async (input: Buffer): Promise<Pixels> => {
  const { data, info } = await sharp(input)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  return { data, width: info.width, height: info.height };
};

const write = ({ data, width, height }: Pixels): Promise<Buffer> =>
  sharp(data, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 1 })
    .toBuffer();

/** Cuts the picture to what `isDrawn` finds; null when that's nothing. */
const trimTo = async (
  pixels: Pixels,
  isDrawn: (offset: number) => boolean,
): Promise<Buffer | null> => {
  const { width, height } = pixels;
  let [left, right, top, bottom] = [width, -1, -1, -1];

  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1)
      if (isDrawn((y * width + x) * 4)) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (top < 0) top = y;
        bottom = y;
      }
  if (right < 0) return null;

  return sharp(await write(pixels))
    .extract({
      left,
      top,
      width: right - left + 1,
      height: bottom - top + 1,
    })
    .png({ compressionLevel: 1 })
    .toBuffer();
};

const trimEmpty = async (input: Buffer) => {
  const pixels = await read(input);

  return trimTo(pixels, (i) => pixels.data[i + 3] >= VISIBLE_ALPHA);
};

const crop = async (input: Buffer, [x, y, w, h]: Crop): Promise<Buffer> => {
  const { width = 0, height = 0 } = await sharp(input).metadata();
  const left = Math.round(x * width);
  const top = Math.round(y * height);

  return sharp(input)
    .extract({
      left,
      top,
      width: Math.min(width - left, Math.round(w * width)),
      height: Math.min(height - top, Math.round(h * height)),
    })
    .png({ compressionLevel: 1 })
    .toBuffer();
};

const isPaper = (data: Buffer, i: number, level: number) =>
  data[i + 3] > 200 &&
  data[i] > level &&
  data[i + 1] > level &&
  data[i + 2] > level;

/** A white box: at least three of its corners are paper. */
const isWhiteBox = ({ data, width, height }: Pixels) =>
  [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
  ].filter(([x, y]) => isPaper(data, (y * width + x) * 4, PAPER)).length >= 3;

const measure = async (input: Buffer) => {
  const { data } = await sharp(input)
    .ensureAlpha()
    .resize(MEASURE_SIZE, MEASURE_SIZE, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  return measureLogo(data);
};

/**
 * Bigger files are read at this size: the smallest crop is still sharper
 * than the largest size written.
 */
const READ_SIZE = 1800;

/** Mostly filled: a picture or a box, not a cut-out logo. */
const FILLED_FROM = 0.9;

const fitLogo = async (key: Key, file: Buffer) => {
  const drawing = await trimEmpty(
    await sharp(file)
      .resize(READ_SIZE, READ_SIZE, { fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 1 })
      .toBuffer(),
  );

  if (!drawing) throw new Error(`${key}: the file is empty`);
  const filled = (await measure(drawing)).cover >= FILLED_FROM;
  const area = CROPS[key];
  let image: Buffer | null = area ? await crop(drawing, area) : drawing;
  let backing: boolean;
  let round = false;

  if (!filled) {
    image = await trimEmpty(image);
    if (!image) throw new Error(`${key}: the crop is empty`);
    backing = needsLogoBacking(await measure(image));
  } else {
    const pixels = await read(image);

    backing = isWhiteBox(pixels);
    round = !backing;
    if (backing) {
      // The paper goes, so the backing's tint is one colour all over.
      const { data } = pixels;

      image = await trimTo(pixels, (i) => !isPaper(data, i, PAPER));
      if (!image) throw new Error(`${key}: nothing but paper`);
      const inked = await read(image);

      for (let i = 0; i < inked.data.length; i += 4)
        if (isPaper(inked.data, i, PURE_PAPER)) inked.data[i + 3] = 0;
      image = await write(inked);
    }
  }

  return { image, backing: BACKING[key] ?? backing, round };
};

const main = async () => {
  const hash = createHash('sha256');
  const entries: Record<string, string[]> = { esc: [], jesc: [] };
  const seen = new Set<string>();
  const bytes: Record<string, number> = { l: 0, s: 0 };

  for (const [size] of SIZES)
    mkdirSync(path.join(outDir, size), { recursive: true });

  for (const [series, folder] of SERIES) {
    const files = readdirSync(path.join(logosDir, folder))
      .filter((name) => /^\d{4}\.png$/.test(name))
      .sort();

    // Side by side, then written down in the order of the years.
    const logos = await Promise.all(
      files.map(async (name) => {
        const key = `${series}-${Number(name.slice(0, 4))}` as Key;
        const logo = await fitLogo(
          key,
          readFileSync(path.join(logosDir, folder, name)),
        );
        const [{ width = 1, height = 1 }, ...webps] = await Promise.all([
          sharp(logo.image).metadata(),
          ...SIZES.map(([, w, h, quality]) =>
            sharp(logo.image)
              .resize(w, h, { fit: 'inside', withoutEnlargement: true })
              .webp({ quality, alphaQuality: 90 })
              .toBuffer(),
          ),
        ]);

        return { key, ...logo, width, height, webps };
      }),
    );

    for (const { key, backing, round, width, height, webps } of logos) {
      seen.add(key);
      SIZES.forEach(([size], i) => {
        bytes[size] += webps[i].length;
        hash.update(`${size}/${key}:`).update(webps[i]);
        writeFileSync(path.join(outDir, size, `${key}.webp`), webps[i]);
      });
      entries[series].push(
        `    ${key.split('-')[1]}: { aspect: ${
          Math.round((width / height) * 1000) / 1000
        }${backing ? ', backing: true' : ''}${round ? ', round: true' : ''} },`,
      );
    }
  }

  const unknown = [...Object.keys(CROPS), ...Object.keys(BACKING)].filter(
    (key) => !seen.has(key),
  );

  if (unknown.length)
    throw new Error(`No logo file for: ${unknown.join(', ')}`);

  const source = `// Written by \`yarn edition-logos\` (scripts/edition-logos.ts). Don't edit.

/** Changes with the files: a cache-busting query on their URLs. */
export const EDITION_LOGOS_VERSION = '${hash.digest('hex').slice(0, 10)}';

export interface EditionLogoData {
  /** Width divided by height. */
  aspect: number;
  /** Drawn on a light backing. */
  backing?: true;
  /** A picture: rounded corners. */
  round?: true;
}

export const EDITION_LOGOS: Record<
  'esc' | 'jesc',
  Readonly<Record<number, EditionLogoData>>
> = {
  esc: {
${entries.esc.join('\n')}
  },
  jesc: {
${entries.jesc.join('\n')}
  },
};
`;
  const before = existsSync(generatedFile)
    ? readFileSync(generatedFile, 'utf8')
    : null;

  if (source !== before) writeFileSync(generatedFile, source);
  console.log(
    `${seen.size} logos → ${outDir} (l/ ${Math.round(
      bytes.l / 1024,
    )} kB, s/ ${Math.round(bytes.s / 1024)} kB).`,
  );
  console.log(
    source !== before
      ? 'Updated src/editionLogos/logos.generated.ts. Upload the folder to R2 (editions/logos/).'
      : 'Nothing changed.',
  );
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
