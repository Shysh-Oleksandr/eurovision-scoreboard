/**
 * Fonts the app serves from `public/fonts/` that aren't kept in the repo
 * (it's public). `yarn dev`, `yarn build` and `yarn build:native` run this
 * first: a file that's missing comes from our CDN and has to match its hash;
 * one that's already there needs no network.
 *
 * A build without the font fails, so nothing ships with a fallback by
 * accident. `--optional` (the dev servers) only warns.
 *
 * docs/custom-fonts-and-font-library.md, "Fonts outside the repo".
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CDN = 'https://cdn.douzepoints.app/fonts/blobs';
const FONTS_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public/fonts',
);

/** File name in `public/fonts/` → sha256, which is also its name on the CDN. */
const FONTS = {
  'neulis-cursive-700.woff2':
    'cca31d52c08a9d724209839c6db58cc86ffe930836bb57589f63b398ed68c166',
};

const optional = process.argv.includes('--optional');
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

const fetchFont = async (name, hash) => {
  const file = path.join(FONTS_DIR, name);
  const local = await readFile(file).catch(() => null);

  if (local && sha256(local) === hash) return;

  const url = `${CDN}/${hash}.woff2`;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });

  if (!response.ok) throw new Error(`${url} answered ${response.status}`);

  const bytes = Buffer.from(await response.arrayBuffer());

  if (sha256(bytes) !== hash) throw new Error(`${url} isn't the expected file`);

  await mkdir(FONTS_DIR, { recursive: true });
  // Renamed into place, so a stopped download never leaves half a font.
  await writeFile(`${file}.part`, bytes);
  await rename(`${file}.part`, file);
  console.log(`Fetched ${name}`);
};

for (const [name, hash] of Object.entries(FONTS)) {
  try {
    await fetchFont(name, hash);
  } catch (error) {
    console.error(`${optional ? 'Warning: ' : ''}${name}: ${error.message}`);
    if (!optional) process.exitCode = 1;
  }
}
