#!/usr/bin/env node
/**
 * Redraws the thumbnails of public designs that came out blank or cut off
 * before the fix of December 2026 (docs/graphics-studio.md §9, "Thumbnails").
 * Reads public designs only and writes nothing but files here; the backend's
 * `npm run repair:design-thumbs -- <folder>` uploads them after a look.
 *
 *   yarn graphics:redraw-thumbs                     # every public design
 *   yarn graphics:redraw-thumbs --ids <id>,<id>     # only these
 *   yarn graphics:redraw-thumbs --known <file.json> # broken for sure: [{ "id" }]
 *   yarn graphics:redraw-thumbs --out <folder>      # default: thumbs-repair/
 *
 * It starts its own dev server (this checkout's code) and draws each design as
 * publishing would. Broken is:
 * - blank, while the fresh drawing isn't;
 * - cut off: closer to an enlarged corner of the fresh drawing than to the
 *   whole of it;
 * - anything in `--known`.
 *
 * Out come `<id>.jpg` for each, `index.html` with old and new side by side and
 * `manifest.json`. Delete a picture you don't want uploaded. Listed there too,
 * without a picture: designs that no longer draw (a photo gone from its site)
 * and thumbnails that only might be cut off.
 *
 * A design that shows its maker's own contest is drawn with the sample one:
 * nobody else has those results. The page says which.
 *
 * About ten minutes for all of them. Needs Google Chrome.
 */
/* global window */
import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import net from 'node:net';
import path from 'node:path';

import { chromium } from 'playwright-core';
import sharp from 'sharp';

const API = process.env.DESIGNS_API ?? 'https://api.douzepoints.app';
const TABS = 4;
const KNOWN = '.scratch/graphics-v2/research/broken-thumbnails.json';

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(`--${name}`);

  return i < 0 ? undefined : args[i + 1];
};
const out = path.resolve(option('out') ?? 'thumbs-repair');
const onlyIds = option('ids')?.split(',');
const knownFile = option('known') ?? (existsSync(KNOWN) ? KNOWN : null);
const known = new Set(
  knownFile ? JSON.parse(readFileSync(knownFile, 'utf8')).map((d) => d.id) : [],
);

/* ---------------- comparing two pictures ---------------- */

const SAMPLE = 48;
const FRESH = 400;

const pixels = (image) =>
  image.removeAlpha().resize(SAMPLE, SAMPLE, { fit: 'fill' }).raw().toBuffer();
const difference = (a, b) =>
  a.reduce((sum, value, i) => sum + (value - b[i]) ** 2, 0) / a.length;

/**
 * How well the thumbnail matches the whole drawing and its best enlarged top
 * left corner. Under 0.3 it was cut off, on all 728 designs of December 2026;
 * up to 0.5 somebody has to look.
 */
async function cutOffScore(old, fresh) {
  const raw = { width: FRESH, height: FRESH, channels: 3 };
  // Decoded once: dozens of corners are cut from it.
  const [thumb, square] = await Promise.all([
    pixels(sharp(old)),
    sharp(fresh)
      .removeAlpha()
      .resize(FRESH, FRESH, { fit: 'fill' })
      .raw()
      .toBuffer(),
  ]);
  const whole = difference(thumb, await pixels(sharp(square, { raw })));

  // They already look the same.
  if (whole < 500) return 1;
  let corner = Infinity;

  for (let zoom = 1.2; zoom <= 3.6; zoom += 0.05) {
    const side = Math.round(FRESH / zoom);

    corner = Math.min(
      corner,
      difference(
        thumb,
        await pixels(
          sharp(square, { raw }).extract({
            left: 0,
            top: 0,
            width: side,
            height: side,
          }),
        ),
      ),
    );
  }

  return corner / whole;
}

/* ---------------- the public designs ---------------- */

/** A run takes minutes: a moment without internet mustn't end it. */
async function get(url, tries = 6) {
  try {
    return await fetch(url);
  } catch (error) {
    if (tries <= 1) throw error;
    await new Promise((resolve) => setTimeout(resolve, 5000));

    return get(url, tries - 1);
  }
}

async function readDesigns() {
  const designs = [];

  // One page at a time: it's the live server.
  for (let page = 1; ; page += 1) {
    const url = `${API}/designs/public?page=${page}&limit=50&sortBy=createdAt&sortOrder=desc`;
    const response = await get(url);

    if (!response.ok) throw new Error(`${response.status} ${url}`);
    const body = await response.json();

    designs.push(...body.designs);
    if (page >= body.totalPages) return designs;
  }
}

/** Its board shows a contest only its maker has. */
const showsOwnContest = ({ design }) => {
  const reads = (elements) =>
    elements.some(
      (el) =>
        ['stats', 'participants'].includes(el.type) ||
        (el.type === 'scoreboard' && (!el.data || el.data.source === 'live')) ||
        (el.children && reads(el.children)),
    );

  return design.data?.source === 'live' && reads(design.elements ?? []);
};

/* ---------------- the app that draws them ---------------- */

const freePort = () =>
  new Promise((resolve, reject) => {
    const server = net.createServer();

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();

      server.close(() => resolve(port));
    });
  });

async function startApp() {
  if (process.env.DESIGNS_APP) {
    return { url: process.env.DESIGNS_APP, stop: () => {} };
  }
  const port = await freePort();
  const app = spawn('npx', ['next', 'dev', '-p', String(port)], {
    env: {
      ...process.env,
      NEXT_PUBLIC_API_URL: API,
      NEXT_PUBLIC_UMAMI_WEBSITE_ID: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  const stop = () => {
    try {
      process.kill(-app.pid);
    } catch {
      // Gone already.
    }
  };
  let log = '';

  app.stdout.on('data', (chunk) => (log += chunk));
  app.stderr.on('data', (chunk) => (log += chunk));
  const url = `http://localhost:${port}`;

  for (let i = 0; i < 120; i += 1) {
    if (app.exitCode !== null) {
      throw new Error(
        `The dev server didn't start. Is one running in this folder already? Give it as DESIGNS_APP=http://localhost:3000.\n${log}`,
      );
    }
    // eslint-disable-next-line no-await-in-loop
    if (
      await fetch(`${url}/dev/redraw-thumbs`).then(
        (r) => r.ok,
        () => false,
      )
    ) {
      return { url, stop };
    }
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  stop();
  throw new Error(`The dev server didn't answer.\n${log}`);
}

/** The page reads from the API without its CORS list, and never writes. */
async function openPage(browser, url) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });

  await page.route(
    (u) => u.href.startsWith(API),
    async (route) => {
      const request = route.request();
      const headers = {
        'access-control-allow-origin': url,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'authorization,content-type',
      };

      if (request.method() !== 'GET') {
        return route.fulfill({
          status: request.method() === 'OPTIONS' ? 204 : 401,
          headers,
        });
      }
      try {
        const response = await get(request.url());

        return await route.fulfill({
          status: response.status,
          headers: { ...headers, 'content-type': 'application/json' },
          body: await response.text(),
        });
      } catch {
        // Still offline, or the page is gone.
        return route.abort().catch(() => {});
      }
    },
  );
  await page.goto(`${url}/dev/redraw-thumbs`, { timeout: 120000 });
  await page.waitForFunction(() => !!window.redrawThumb);
  // The line-up for designs that list the participants.
  await page.waitForTimeout(1500);

  return page;
}

/* ---------------- the page to look at ---------------- */

const escape = (text) =>
  String(text).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]),
  );

const report = ({ redrawn, gone, maybe, checked }) => {
  const picture = (src, label) =>
    `<figure>${
      src ? `<img src="${escape(src)}" loading="lazy">` : '<i>none</i>'
    }<figcaption>${label}</figcaption></figure>`;
  const row = (d) =>
    `<section><h2>${escape(d.name)}</h2><p>${d.id}, ${d.why}${
      d.sample ? ', <b>with sample results</b>' : ''
    }</p><div>${picture(d.old, 'now')}${picture(
      `${d.id}.jpg`,
      'new',
    )}</div></section>`;
  const list = (title, designs, note) =>
    designs.length
      ? `<h1>${title}: ${designs.length}</h1><p>${note}</p>${designs
          .map(
            (d) =>
              `<section><h2>${escape(d.name)}</h2><p>${d.id}${
                d.what ? `, ${escape(d.what)}` : ''
              }</p><div>${picture(d.old, 'now')}</div></section>`,
          )
          .join('')}`
      : '';

  return `<!doctype html><meta charset="utf-8"><title>Thumbnails to repair</title><style>body{font:15px system-ui;margin:24px;background:#18181c;color:#eee}h1{font-size:22px;margin:32px 0 4px}h2{font-size:15px;margin:0}section{display:inline-block;vertical-align:top;margin:12px 20px 12px 0}section p{margin:2px 0 6px;color:#aaa;font-size:12px}div{display:flex;gap:8px}figure{margin:0}img{height:220px;display:block;background:#333}figcaption{font-size:12px;color:#aaa}</style><h1>Redrawn: ${
    redrawn.length
  } of ${checked}</h1><p>${
    redrawn.filter((d) => d.sample).length
  } of them show their maker's own contest, which only the maker has: drawn with the sample final. Delete a picture you don't want uploaded.</p>${redrawn
    .map(row)
    .join('')}${list(
    'Can’t be drawn any more',
    gone,
    'A picture is gone from its site. They keep the thumbnail they have.',
  )}${list(
    'Maybe cut off',
    maybe,
    'Not redrawn. Put the ones that are in a --known file.',
  )}`;
};

/* ---------------- run ---------------- */

const all = await readDesigns();
const queue = all.filter((d) => !onlyIds || onlyIds.includes(d._id));
const checked = queue.length;
const redrawn = [];
const gone = [];
const maybe = [];
const failed = [];

console.log(`${checked} of ${all.length} public designs to look at`);
rmSync(path.join(out, 'manifest.json'), { force: true });
mkdirSync(out, { recursive: true });
const app = await startApp();
let browser;

try {
  browser = await chromium.launch({ channel: 'chrome' });
  let done = 0;
  const work = async () => {
    const page = await openPage(browser, app.url);

    for (let d = queue.shift(); d; d = queue.shift()) {
      const entry = {
        id: d._id,
        name: d.name,
        old: d.thumbnailUrl ?? null,
        sample: showsOwnContest(d),
      };

      try {
        const response = d.thumbnailUrl ? await get(d.thumbnailUrl) : null;
        const old = response?.ok
          ? Buffer.from(await response.arrayBuffer())
          : null;
        const fresh = await page.evaluate(
          (design) => window.redrawThumb(design),
          d.design,
        );
        const picture = Buffer.from(fresh.dataUrl.split(',')[1], 'base64');
        const isOldBlank =
          !old ||
          (await page.evaluate(
            (dataUrl) => window.isBlankThumb(dataUrl),
            `data:image/jpeg;base64,${old.toString('base64')}`,
          ));
        const score = isOldBlank ? 1 : await cutOffScore(old, picture);
        const why = !old
          ? 'no thumbnail'
          : isOldBlank && !fresh.blank
          ? 'blank'
          : score < 0.3
          ? 'cut off'
          : known.has(d._id)
          ? 'known as broken'
          : null;

        if (why && fresh.gone.length) {
          gone.push({ ...entry, what: fresh.gone.join(' ') });
        } else if (why && !fresh.blank) {
          writeFileSync(path.join(out, `${d._id}.jpg`), picture);
          redrawn.push({ ...entry, why });
        } else if (!why && score < 0.5) {
          maybe.push(entry);
        }
      } catch (error) {
        failed.push(`${d._id}: ${String(error).split('\n')[0]}`);
        await page.goto(`${app.url}/dev/redraw-thumbs`, { timeout: 120000 });
        await page.waitForFunction(() => !!window.redrawThumb);
      }
      done += 1;
      if (done % 100 === 0) console.log(`${done} of ${checked}`);
    }
    await page.close();
  };

  await Promise.all(Array.from({ length: Math.min(TABS, checked) }, work));
} finally {
  await browser?.close();
  app.stop();
}

// Newest first, as Community shows them.
const order = new Map(all.map((d, i) => [d._id, i]));

[redrawn, gone, maybe].forEach((list) =>
  list.sort((a, b) => order.get(a.id) - order.get(b.id)),
);
writeFileSync(
  path.join(out, 'manifest.json'),
  `${JSON.stringify(
    redrawn.map(({ id, old, why }) => ({ id, thumbnailUrl: old, why })),
    null,
    1,
  )}\n`,
);
writeFileSync(
  path.join(out, 'index.html'),
  report({ redrawn, gone, maybe, checked }),
);
console.log(
  `${redrawn.length} redrawn (${
    redrawn.filter((d) => d.sample).length
  } with sample results), ${gone.length} can't be drawn any more, ${
    maybe.length
  } maybe cut off`,
);
if (failed.length) console.log(`Failed:\n${failed.join('\n')}`);
console.log(`Look at ${path.join(out, 'index.html')}`);
