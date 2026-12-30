/**
 * Drives the real app (the static export) through the store scenes.
 *
 * A session is one browser context for one device and locale. Votes are the
 * real ESC 2026 final (esc2026-final.csv, from Wikipedia's detailed voting
 * tables), imported through the predefinition modal and replayed in the real
 * spokesperson order. Signed-in sessions talk to the throwaway backend
 * (backend.mjs). Production is only read: the public themes and the official
 * calendar events.
 */
/* global document, window, innerHeight, innerWidth, localStorage, indexedDB, MutationObserver, getComputedStyle, Element -- page functions */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

import {
  BACKEND_URL,
  REVIEW_CODE,
  REVIEW_EMAIL,
  dressTestAccount,
  resetSignInLimits,
} from './backend.mjs';
import { LOCALES, captureScale } from './devices.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const VOTES_CSV = path.join(HERE, 'esc2026-final.csv');
const TRIVIA_DATA = 'public/data/trivia/esc-trivia.json';
const API = 'https://api.douzepoints.app';

/** Juries announced before the hero shot: Denmark's 12 goes to Bulgaria next. */
const JURIES_BEFORE_HERO = 22;
/**
 * Moment of the 2026 douze points animation to freeze, ms into it
 * (src/douze/specs/year2026.ts): the gold covers the row and the 12 box and
 * holds there until 1990 ms.
 */
const DOUZE_FRAME_MS = 1300;
/** The History slide's page, and the final its Trivia neighbour asks about. */
const HISTORY_PATH = '/history/country/se';
const TRIVIA_YEAR = 2021;
/** The stats view shown (a `simulation.finalStats` message key). */
const STATS_TAB = 'votesTab';
/** The winner's real total, shown once the count-up ends. */
const WINNER_POINTS = '516';
/** Saved-contest library counts on the signed-in setup (mock numbers). */
const MOCK_SUMMARY = {
  followersCount: 48,
  followingCount: 31,
  customThemesCount: 7,
  savedThemesCount: 15,
  privateContestsCount: 6,
  publicContestsCount: 3,
  designsCount: 4,
  savedDesignsCount: 9,
};
/** Public GETs a signed-out session may make to production. */
const PUBLIC_GETS = [/^\/themes\/public$/, /^\/profiles\/[^/]+\/following-status$/];

export const messages = (locale) =>
  JSON.parse(readFileSync(`messages/${locale}.json`, 'utf8'));

// --- Page setup ------------------------------------------------------------

/** Runs in the page before any app code. */
const initPage = ({ insets, bottomBar, locale }) => {
  // mulberry32: the same votes, heart sizes and confetti on every run.
  let seed = 20260516;

  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);

    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;

    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  localStorage.setItem('app-locale', locale);
  // Not a new fan's device: no start screen, the full setup
  // (docs/first-visit.md §4).
  localStorage.setItem(
    'first-visit-storage',
    JSON.stringify({
      state: { isNew: false, startDone: true, realSetupAdopted: true },
      version: 0,
    }),
  );

  // The seasonal "Your year" card stays off the setup, whatever the date.
  const year = new Date().getFullYear();

  localStorage.setItem(
    'your-year-card',
    JSON.stringify({ state: { hiddenYears: [year - 1, year] }, version: 0 }),
  );
  // Phones' one-tap Random gives the whole vote, and no "Choose a country"
  // hint: the board as it is after the first vote.
  if (!localStorage.getItem('sim-view-storage')) {
    localStorage.setItem(
      'sim-view-storage',
      JSON.stringify({
        state: { minimalView: false, phoneColumns: 'auto', quickRandom: 'voter', boardTapped: true },
        version: 0,
      }),
    );
  }

  // React owns <html>'s attributes, so the insets go in a <style> it doesn't
  // know about, put back if hydration drops it.
  const css = `html{--safe-area-inset-top:${
    insets.top
  }px;--safe-area-inset-bottom:${
    insets.bottom
  }px;--safe-area-inset-left:0px;--safe-area-inset-right:0px}${
    bottomBar === undefined
      ? ''
      : `:root{--safe-bottom-bar:${bottomBar}px!important}`
  }`;
  const addStyle = () => {
    if (!document.documentElement) return;
    if (document.getElementById('store-shot-insets')) return;
    const style = document.createElement('style');

    style.id = 'store-shot-insets';
    style.textContent = css;
    document.documentElement.appendChild(style);
  };

  addStyle();
  new MutationObserver(addStyle).observe(document, {
    childList: true,
    subtree: true,
  });
};

const ICONS = {
  iosSignal:
    '<svg width="18" height="12" viewBox="0 0 18 12" fill="#fff"><rect x="0" y="7.5" width="3" height="4.5" rx="1"/><rect x="5" y="5" width="3" height="7" rx="1"/><rect x="10" y="2.5" width="3" height="9.5" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>',
  iosWifi:
    '<svg width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M2.1 4.6a9 9 0 0 1 12.8 0"/><path d="M4.7 7.2a5.4 5.4 0 0 1 7.6 0"/><path d="M8.5 11 6.9 9.4a2.3 2.3 0 0 1 3.2 0Z" fill="#fff"/></svg>',
  iosBattery:
    '<svg width="28" height="13" viewBox="0 0 28 13"><rect x="0.5" y="0.5" width="24" height="12" rx="3.8" fill="none" stroke="#fff" stroke-opacity=".35"/><rect x="2" y="2" width="21" height="9" rx="2.5" fill="#fff"/><path d="M26 4.4v4.2a2.3 2.3 0 0 0 0-4.2Z" fill="#fff" fill-opacity=".4"/></svg>',
  androidWifi:
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="#fff"><path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.08 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z"/></svg>',
  androidSignal:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="#fff"><path d="M2 22h20V2z"/></svg>',
  androidBattery:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z"/></svg>',
};

/**
 * The status bar, light as the apps' SystemBars style is DARK (light icons)
 * on every theme, and the home indicator / gesture handle in `handleColor`.
 */
const drawSystemChrome = ({
  chrome,
  insets,
  statusBarPadding,
  handle,
  handleColor,
  icons,
}) => {
  document.getElementById('store-shot-chrome')?.remove();
  const root = document.createElement('div');

  root.id = 'store-shot-chrome';
  root.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;pointer-events:none;color:#fff;';

  const bar = (html, css) => {
    const el = document.createElement('div');

    el.style.cssText = `position:absolute;left:0;right:0;display:flex;align-items:center;${css}`;
    el.innerHTML = html;
    root.appendChild(el);
  };
  const row = (...items) =>
    `<span style="display:flex;align-items:center;gap:6px">${items.join(
      '',
    )}</span>`;
  const top = `top:0;height:${insets.top}px;`;

  if (chrome === 'ios-phone') {
    // The Dynamic Island isn't part of a screenshot; the time and icons sit
    // centred in the two ears beside it.
    bar(
      `<span style="width:30%;text-align:center;font:600 17px/1 -apple-system,system-ui;letter-spacing:-.2px">9:41</span><span style="flex:1"></span><span style="width:30%;display:flex;justify-content:center">${row(
        icons.iosSignal,
        icons.iosWifi,
        icons.iosBattery,
      )}</span>`,
      `${top}padding:0 8px;`,
    );
  } else if (chrome === 'ios-tablet') {
    bar(
      `<span style="font:600 14px/1 -apple-system,system-ui">9:41&nbsp;&nbsp;Tue Jun 9</span><span style="flex:1"></span>${row(
        icons.iosWifi,
        '<span style="font:600 14px/1 -apple-system,system-ui">100%</span>',
        icons.iosBattery,
      )}`,
      `${top}padding:0 20px;`,
    );
  } else {
    bar(
      `<span style="font:500 14px/1 Roboto,'Google Sans',system-ui">12:00</span><span style="flex:1"></span>${row(
        icons.androidWifi,
        icons.androidSignal,
        icons.androidBattery,
      )}`,
      `${top}padding:0 ${statusBarPadding}px;`,
    );
  }
  bar(
    `<span style="margin:auto;width:${handle.width}px;height:${handle.height}px;border-radius:${handle.height}px;background:${handleColor}"></span>`,
    `bottom:${handle.bottom}px;height:${handle.height}px;`,
  );

  // Outside <body>, which React renders.
  document.documentElement.appendChild(root);
};

// --- Helpers ---------------------------------------------------------------

const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const scrollToTop = (page) =>
  page.evaluate(() => {
    window.scrollTo(0, 0);
    for (const el of document.querySelectorAll('*')) {
      if (el.scrollTop) el.scrollTop = 0;
    }
  });

/** Fonts loaded and every image on screen decoded. */
const settle = async (page) => {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const onScreen = [...document.images].filter((img) => {
      const box = img.getBoundingClientRect();

      return (
        box.bottom > 0 &&
        box.top < innerHeight &&
        box.right > 0 &&
        box.left < innerWidth &&
        box.width > 0
      );
    });

    // Capped: a lazy image clipped by a scroller never loads.
    await Promise.race([
      Promise.all(onScreen.map((img) => img.decode().catch(() => {}))),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
  });
  await page.waitForTimeout(300);
};

/**
 * Draws the status bar and home indicator and saves the screen, scrolled to
 * the top unless `keepScroll`.
 */
const capture = async (session, scene, { keepScroll = false } = {}) => {
  const { page, device, rawDir } = session;
  const { chrome, insets, handle, viewport } = device;
  const draw = (handleColor) =>
    page.evaluate(drawSystemChrome, {
      chrome,
      insets,
      statusBarPadding: device.statusBarPadding,
      handle,
      handleColor,
      icons: ICONS,
    });

  if (!keepScroll) await scrollToTop(page);
  await settle(page);

  // Like the real ones, the home indicator and gesture handle turn dark over
  // light content.
  await draw('transparent');
  const behindHandle = await page.screenshot({
    clip: {
      x: (viewport.width - handle.width) / 2,
      y: viewport.height - handle.bottom - handle.height,
      width: handle.width,
      height: handle.height,
    },
  });
  const { channels } = await sharp(behindHandle).stats();
  const luminance =
    (0.2126 * channels[0].mean +
      0.7152 * channels[1].mean +
      0.0722 * channels[2].mean) /
    255;

  await draw(luminance > 0.5 ? 'rgba(0,0,0,.85)' : '#fff');
  await sharp(await page.screenshot())
    .flatten({ background: '#000' })
    .png()
    .toFile(path.join(rawDir, `${scene}.png`));
  await page.evaluate(() =>
    document.getElementById('store-shot-chrome')?.remove(),
  );
};

/** Opens What's New once, which clears the unread dot on the feedback button. */
const markWhatsNewSeen = async ({ page, button, t }) => {
  const tab = page
    .getByRole('tab', { name: t.feedbackInfo.whatsNew, exact: true })
    .first();

  await button(t.feedbackInfo.buttonTooltip).click();
  await tab.click();
  await page.waitForTimeout(400);
  await button(t.common.close).last().click();
  await tab.waitFor({ state: 'hidden' });
  await page.waitForTimeout(500);
};

/**
 * Local settings, set before signing in: an account's synced settings win
 * over local ones once signed in, and a new account takes the local ones up.
 * Predefined voting on, Vote randomly giving 1–8 and 10, then the 12; and a
 * fixed theme year.
 */
const applySettings = async ({ page, button, t }, { themeYear }) => {
  await page.evaluate((year) => {
    const data = JSON.parse(localStorage.getItem('general-storage'));

    data.state.settings.enablePredefinedVotes = true;
    data.state.settings.useGroupedJuryPoints = true;
    data.state.settings.syncThemeWithContest = false;
    // No winter snow in the store screenshots, whatever the date.
    data.state.settings.winterEffects = 'off';
    // Nor the toast that offers it once a winter (named by its December).
    const now = new Date();

    data.state.settings.winterToastSeason =
      now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1;
    data.state.themeYear = year;
    localStorage.setItem('general-storage', JSON.stringify(data));
  }, themeYear);
  await page.reload();
  await button(t.common.start).waitFor();
  await page.waitForTimeout(800);
};

const signIn = async ({ page, button, t }) => {
  await button(t.widgets.profile.signIn).first().click();
  await page
    .getByText(t.widgets.profile.continueWithEmail, { exact: true })
    .first()
    .click();
  await page
    .getByPlaceholder(t.widgets.profile.emailSignIn.emailPlaceholder)
    .fill(REVIEW_EMAIL);
  await button(t.widgets.profile.emailSignIn.sendCode).click();
  await page.waitForTimeout(1200);
  await page.keyboard.type(REVIEW_CODE);
  await page.waitForTimeout(500);
  const go = button(t.widgets.profile.emailSignIn.signIn);

  if (await go.count()) await go.click().catch(() => {});
  // The profile modal opens after signing in.
  await button(t.common.close).last().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await button(t.common.close).last().click();
  await page.waitForTimeout(1200);
};

/** The voter's whole vote: the column's button, or the phone sheet's Random. */
const wholeVoteButton = ({ page, t }) =>
  page
    .getByRole('button', {
      name: new RegExp(`, ${escapeRe(t.simulation.view.wholeVote)}$`),
    })
    .first();

/**
 * Grand Final only, the real spokesperson order and the Rest of the World
 * (Voters → Set voters → The year's real voters),
 * then the real votes imported in the predefinition modal.
 */
const startGrandFinal = async (session) => {
  const { page, button, t } = session;
  const gfOnly = button(t.setup.eventSetupModal.grandFinalOnly);

  if ((await gfOnly.getAttribute('aria-pressed')) !== 'true') {
    await gfOnly.click();
    const confirm = button(t.common.confirm);

    if (await confirm.count()) await confirm.click();
  }
  await button(t.common.start).click();
  await page.getByRole('tab', { name: t.setup.eventStageModal.voters }).click();
  const setVoters = button(t.setup.stageSetup.setVoters);

  // Scrolling closes the menu, so scroll before opening it (short windows).
  await page.waitForTimeout(500);
  await setVoters.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await setVoters.dispatchEvent('click');
  await page
    .getByRole('menuitem', { name: t.setup.stageSetup.fillYear })
    .first()
    .dispatchEvent('click');
  await page.waitForTimeout(400);
  const [before, after] = t.setup.eventStageModal.startStage.split('{stageName}');

  await page
    .getByRole('button', {
      name: new RegExp(`^${escapeRe(before)}.+${escapeRe(after)}$`),
    })
    .last()
    .click();

  const input = page.locator('input[type="file"][accept=".xlsx,.xls,.csv"]');

  await input.first().waitFor({ state: 'attached', timeout: 20000 });
  await input.first().setInputFiles(VOTES_CSV);
  await page
    .getByText(
      t.setup.votingPredefinition.spreadsheet.importSuccess.split('{')[0],
    )
    .first()
    .waitFor({ timeout: 10000 });
  await page.waitForTimeout(800);
  await button(t.setup.votingPredefinition.saveVotes).click();
  await wholeVoteButton(session).waitFor({ timeout: 20000 });
  await page.waitForTimeout(1500);
};

/**
 * Gives the first 22 juries' votes, then Denmark's 1–8 and 10 and its 12 to
 * Bulgaria, and freezes the douze points animation at DOUZE_FRAME_MS. A
 * whole vote is two taps: a jury's 1–10, then its 12. Between Denmark's, the
 * place numbers come back: rows that moved up show an arrow for 3 s
 * (CountryPlaceNumber's ARROW_DISPLAY_DURATION_MS).
 */
const playToDouzePoints = async (session) => {
  const { page } = session;
  const wholeVote = wholeVoteButton(session);

  for (let i = 0; i < JURIES_BEFORE_HERO * 2; i += 1) {
    await wholeVote.click();
    await page.waitForTimeout(i % 2 ? 700 : 350);
  }
  // The last jury's points leave the rows about 3 s after its 12; wait that
  // out, or it takes Denmark's away too.
  await page.waitForTimeout(4500);
  await wholeVote.click();
  await page.waitForTimeout(3600);
  await scrollToTop(page);
  await page.waitForTimeout(400);
  await wholeVote.click();

  // The animation starts once the row has moved up. It runs as Web
  // Animations on one clock per layer (DouzeSpecPlayer), and can remount (a
  // column-count change), so freeze, let that happen, and freeze again.
  await page
    .locator('[data-douze-player]')
    .first()
    .waitFor({ state: 'attached', timeout: 15000 });
  for (let pass = 0; pass < 2; pass += 1) {
    await page.evaluate((ms) => {
      for (const animation of document.getAnimations()) {
        const { target } = animation.effect ?? {};

        if (!target?.closest('[data-douze-player]')) continue;
        animation.pause();
        animation.currentTime = ms;
      }
    }, DOUZE_FRAME_MS);
    await page.waitForTimeout(500);
  }
};

/** Throws if the app removed the animation before the screenshot. */
const assertDouzeOnScreen = async (page) => {
  if (!(await page.locator('[data-douze-player]').count())) {
    throw new Error('The douze points animation ended before the screenshot');
  }
};

/**
 * Gives every remaining vote (At random → All juries, then All countries;
 * on phones both are in the pulled-up sheet) and waits for the winner modal.
 */
const finishToWinner = async ({ page, button, t }) => {
  const winner = page.getByText(t.simulation.winnerModal.title);
  const { allJuries, allCountries, showMoreControls } = t.simulation.view;

  for (const label of [allJuries, allCountries]) {
    const all = button(label);

    if (!(await all.isVisible().catch(() => false))) {
      await button(showMoreControls).first().click();
    }
    await all.click();
    await page.waitForTimeout(2500);
  }
  await winner.waitFor({ timeout: 30000 });
  await scrollToTop(page);
  // The points count up over an invisible copy of the final number.
  await page.waitForFunction(
    ({ title, points }) => {
      const heading = [...document.querySelectorAll('h1')].find(
        (h) => h.textContent === title,
      );

      return [...(heading?.nextElementSibling?.querySelectorAll('span') ?? [])].some(
        (span) =>
          span.textContent === points &&
          !span.children.length &&
          getComputedStyle(span).visibility === 'visible',
      );
    },
    { title: t.simulation.winnerModal.title, points: WINNER_POINTS },
  );
  await page.waitForTimeout(800);
};

/** Closes the winner modal (a click on its overlay) without starting over. */
const closeWinner = async ({ page }) => {
  await page.mouse.click(page.viewportSize().width / 2, 100);
  await page.waitForTimeout(1500);
};

/**
 * In the app the confetti falls in front of everything; for the still it
 * moves into the winner overlay, between its dimmed backdrop and the card.
 */
const confettiBehindCard = (page) =>
  page.evaluate(() => {
    const canvas = [...document.querySelectorAll('canvas')].find(
      (c) => c.style.zIndex === '1000',
    );
    const card = [...document.querySelectorAll('div')].find(
      (d) => d.style.borderRadius === '22px' && d.style.position === 'relative',
    );
    const overlay = card?.parentElement;

    if (!canvas || !overlay) throw new Error('No confetti or winner card');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', zIndex: '101' });
    card.style.zIndex = '200';
    overlay.insertBefore(canvas, card);
  });

// --- Sessions --------------------------------------------------------------

/**
 * Opens the app for one device and locale. `account` routes the API to the
 * throwaway backend; otherwise only the public theme list may reach
 * production.
 */
const openSession = async ({ browser, url, device, locale, rawDir, account, publicReads }) => {
  const t = messages(locale);
  const context = await browser.newContext({
    viewport: device.viewport,
    deviceScaleFactor: captureScale(device),
    userAgent: device.userAgent,
    hasTouch: device.hasTouch ?? true,
    locale: LOCALES[locale],
  });
  let page;

  await context.addInitScript(initPage, {
    insets: device.insets,
    bottomBar: device.bottomBar,
    locale,
  });
  // Fetched outside the page and answered with CORS headers: the API's
  // allowlist doesn't include this localhost origin.
  await context.route(/^https:\/\/api\.douzepoints\.app\//, async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    const cors = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    };

    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: cors });
    }
    if (account) {
      if (account.mockSummary && pathname === '/profiles/me/summary') {
        return route.fulfill({
          status: 200,
          headers: { ...cors, 'content-type': 'application/json' },
          body: JSON.stringify(MOCK_SUMMARY),
        });
      }
      // The setup's Calendar shows the real official events: a public list,
      // read from production without the test account's token.
      if (account.officialEvents && pathname === '/calendar-events/row') {
        const events = await fetch(`${API}/calendar-events/row?official=next`);

        return route.fulfill({
          status: events.status,
          headers: { ...cors, 'content-type': 'application/json' },
          body: await events.text(),
        });
      }
      const response = await route.fetch({
        url: request.url().replace(API, BACKEND_URL),
      });

      return route.fulfill({ response, headers: { ...response.headers(), ...cors } });
    }
    if (
      publicReads &&
      request.method() === 'GET' &&
      PUBLIC_GETS.some((re) => re.test(pathname))
    ) {
      const response = await route.fetch();

      return route.fulfill({ response, headers: { ...response.headers(), ...cors } });
    }

    // An answer, not a failure: with none the app says it can't reach
    // DouzePoints.
    return route.fulfill({
      status: 404,
      headers: { ...cors, 'content-type': 'application/json' },
      body: '{}',
    });
  });
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const session = { context, page, button, t, device, locale, rawDir, url };

  await page.goto(url);
  await button(t.common.start).waitFor();
  await markWhatsNewSeen(session);

  return session;
};

/**
 * A library list (Themes, Contests) sorted by `label`: the toolbar's Sort by
 * select, or on phones the Sort button's sheet.
 */
const pickLibrarySort = async ({ page, button, t }, label) => {
  const sheetButton = page.locator('.dp-lib-sortbtn:visible').first();

  if (await sheetButton.count()) {
    await sheetButton.click();
    await page.getByRole('radio', { name: label, exact: true }).click();
    await button(t.common.done).last().click();
  } else {
    await page
      .locator('.dp-capsel:visible', { hasText: t.widgets.sortBadges.sortBy })
      .first()
      .click();
    await page.getByRole('menuitemcheckbox', { name: label, exact: true }).click();
  }
};

/** Community themes, most liked first, read from production. */
const themesSession = async (session) => {
  const { page, t } = session;

  await applySettings(session, { themeYear: '2024' });
  await page.getByText(t.widgets.themes.title, { exact: true }).first().click();
  await page
    .locator('[role="tab"]:visible', { hasText: t.widgets.community })
    .first()
    .click();
  await page.waitForTimeout(1500);
  const sorted = page.waitForResponse(
    (r) =>
      r.url().includes('/themes/public') &&
      !r.url().includes('sortBy=createdAt'),
    { timeout: 45000 },
  );

  await Promise.all([
    sorted,
    pickLibrarySort(session, t.widgets.sortBadges.mostLiked),
  ]);
  // The cards and their preview images.
  await page.waitForTimeout(3500);
  await capture(session, 'themes');
};

/** Scores the real final up to Denmark's douze points. */
const scoreboardSession = async (session) => {
  await applySettings(session, { themeYear: '2026' });
  await startGrandFinal(session);
  await playToDouzePoints(session);
  await capture(session, 'scoreboard');
  await assertDouzeOnScreen(session.page);
};

/** The same final's winner. */
const winnerSession = async (session) => {
  await applySettings(session, { themeYear: '2026' });
  await startGrandFinal(session);
  await finishToWinner(session);
  await confettiBehindCard(session.page);
  await session.page.waitForTimeout(2000);
  await capture(session, 'winner');
};

/** The finished final in another year's theme: its stats or share image. */
const resultsSession = async (session, scene, themeYear) => {
  const { page, button, t } = session;
  const { phaseActions, header, finalStats } = t.simulation;

  await applySettings(session, { themeYear });
  await startGrandFinal(session);
  await finishToWinner(session);
  await closeWinner(session);
  if (scene === 'stats') {
    await button(phaseActions.viewStats).first().click();
    await page.getByRole('tab', { name: finalStats[STATS_TAB], exact: true }).first().click();
    // The ring of flags sweeps in.
    await page.waitForTimeout(4000);
  } else {
    await button(header.share).first().click();
    // The picture is drawn once the dialog opens.
    await page.waitForTimeout(5000);
  }
  await capture(session, scene);
};

/** A country's History page. */
const historySession = async (session) => {
  const { page, url } = session;

  await applySettings(session, { themeYear: '2023' });
  await page.goto(`${url}${HISTORY_PATH}`);
  await page.waitForTimeout(4000);
  await capture(session, 'history');
};

/**
 * Trivia's Years board of TRIVIA_YEAR, half done: some rows found and one in
 * play with two wrong guesses, so its clues are open. Never a daily puzzle,
 * which would give its answer away. Seeded where the app keeps it
 * (triviaStore.ts, `trivia-storage`).
 */
const triviaSession = async (session) => {
  const { page, button, t } = session;
  const { entries } = JSON.parse(readFileSync(TRIVIA_DATA, 'utf8'));
  const rows = entries
    .filter((entry) => entry.year === TRIVIA_YEAR && entry.final?.place)
    .sort((a, b) => a.final.place - b.final.place);
  // Places found and the points each took; the first gap is the row in play.
  const found = { 1: 12, 2: 10, 4: 8, 5: 12, 7: 12, 8: 10, 11: 7, 12: 12, 16: 8, 20: 10, 24: 12 };
  const boards = Object.fromEntries(
    Object.entries(found).map(([place, points]) => [rows[place - 1].id, points]),
  );
  const inPlay = rows[2].id;
  const wrong = [rows[9].id, rows[17].id];

  await applySettings(session, { themeYear: String(TRIVIA_YEAR) });
  await page.evaluate((state) => {
    localStorage.setItem('trivia-storage', JSON.stringify({ state, version: 2 }));
  }, {
    progress: { results: {}, boards },
    introSeen: true,
    boardGuesses: { [inPlay]: wrong },
    roadGuesses: {},
    roadAwarded: 0,
    quiz: null,
    quizFilter: 'all',
    quizRecent: [],
  });
  await page.reload();
  await button(t.common.start).waitFor();
  await page.waitForTimeout(800);
  await page.getByText(t.trivia.title, { exact: true }).first().click();
  await page.getByRole('tab', { name: t.trivia.boards.tab, exact: true }).click();
  await page.getByRole('button', { name: new RegExp(`${TRIVIA_YEAR}\\b`) }).last().click();
  await page.waitForTimeout(1500);
  // On short phones the clues cover the row in play: scroll the list to it.
  await scrollToTop(page);
  await page
    .locator('ol button[aria-pressed="true"]')
    .first()
    .evaluate((row) => {
      row.style.scrollMarginBottom = '4px';
      row.scrollIntoView({ block: 'nearest' });
    });
  await page.waitForTimeout(500);
  await capture(session, 'trivia', { keepScroll: true });
};

/**
 * The Graphics library counts this device's drafts (IndexedDB), not the
 * account's: a few placeholder records give it a mock number too. Nothing
 * opens them.
 */
const mockDesignDrafts = (page, count) =>
  page.evaluate(
    (n) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('DouzePoints');

        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;

          if (!db.objectStoreNames.contains('graphicsDesigns')) {
            db.close();
            reject(new Error('No graphicsDesigns store yet'));

            return;
          }
          const tx = db.transaction('graphicsDesigns', 'readwrite');

          for (let i = 1; i <= n; i += 1) {
            tx.objectStore('graphicsDesigns').put({ id: `store-shot-${i}`, name: `Design ${i}`, updatedAt: Date.now() });
          }
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    count,
  );

/** Signed in: the setup with the account's library. */
const setupSession = async (session) => {
  const { page } = session;

  await mockDesignDrafts(page, MOCK_SUMMARY.designsCount);
  await applySettings(session, { themeYear: '2026' });
  await signIn(session);
  await scrollToTop(page);
  await page.waitForTimeout(1500);
  await capture(session, 'setup');
};

/** Creates the test account and gives it its name and avatar. */
const seedSession = async (session) => {
  await signIn(session);
  dressTestAccount();
};

/**
 * The banners' board (banners.mjs), on desktop in the column layout: the
 * real final up to Denmark's 12 for Bulgaria, frozen once the row is gold,
 * captured without the page background so the rows can sit on the banner's.
 * Saves banner.png and banner.json (the rows' boxes in CSS px).
 */
const bannerSession = async (session) => {
  const { page, rawDir } = session;

  await applySettings(session, { themeYear: '2026' });
  await startGrandFinal(session);
  await playToDouzePoints(session);
  // By the 12 the app has moved on to France, whose own row is dimmed while
  // it votes; in the still every row shows at full strength.
  await page.addStyleTag({
    content:
      '.dp-sim-board .cursor-not-allowed{opacity:1!important}html,.theme-default{background:none!important;background-color:transparent!important}',
  });
  await page.waitForTimeout(100);
  const layout = await page.evaluate(() => ({
    viewport: { width: window.innerWidth, height: innerHeight },
    board: (() => {
      const box = document.querySelector('.dp-sim-board').getBoundingClientRect();

      return { x: box.x, y: box.y };
    })(),
    // The board patches its rows' getBoundingClientRect to undo its zoom
    // (BoardStage's patchRowRects); the prototype's gives the rows on screen.
    rows: [...document.querySelectorAll('.dp-sim-board [data-flip-id]')].map(
      (row) => {
        const box = Element.prototype.getBoundingClientRect.call(row);

        return { x: box.x, y: box.y, width: box.width, height: box.height };
      },
    ),
  }));

  await page.screenshot({
    path: path.join(rawDir, 'banner.png'),
    omitBackground: true,
  });
  await assertDouzeOnScreen(page);
  writeFileSync(path.join(rawDir, 'banner.json'), JSON.stringify(layout));
};

export const BANNER_SESSION = { name: 'banner', scenes: ['banner'], run: bannerSession };

/** Which session makes which scene. */
export const SESSIONS = [
  { name: 'scoreboard', scenes: ['scoreboard'], run: scoreboardSession },
  { name: 'winner', scenes: ['winner'], run: winnerSession },
  { name: 'setup', scenes: ['setup'], account: { mockSummary: true, officialEvents: true }, run: setupSession },
  { name: 'history', scenes: ['history'], run: historySession },
  { name: 'themes', scenes: ['themes'], publicReads: true, run: themesSession },
  { name: 'trivia', scenes: ['trivia'], run: triviaSession },
  { name: 'stats', scenes: ['stats'], run: (s) => resultsSession(s, 'stats', '2025') },
  { name: 'share', scenes: ['share'], run: (s) => resultsSession(s, 'share', '2022') },
];

/** Runs one session; on failure saves what the page showed. */
export const runSession = async (spec, options) => {
  // Every device and language signs in again; the throwaway backend's
  // sign-in rate limits would lock the review address after a few dozen.
  if (spec.account) resetSignInLimits();
  const browser = await options.device.browser.launch();
  let session;

  try {
    session = await openSession({ ...options, browser, account: spec.account, publicReads: spec.publicReads });
    await spec.run(session);
  } catch (error) {
    if (session) {
      await session.page
        .screenshot({ path: path.join(options.rawDir, `debug-${spec.name}.png`) })
        .catch(() => {});
    }
    throw error;
  } finally {
    await browser.close();
  }
};

export const seedAccount = (options) =>
  runSession({ name: 'seed', account: {}, run: seedSession }, { ...options, scenes: [] });
