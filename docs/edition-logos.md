# Edition logos

Pick Eurovision 2019 and the scoreboard shows its star instead of Israel's
heart: each edition's own logo, on by default. Spec and decisions:
`.scratch/edition-logos/`; mock: `.impeccable/mocks/official-logos.html`.
Code: `src/editionLogos/`, `scripts/edition-logos.ts`.

In the interface it's "each edition's logo", never "official" (GLOSSARY).

## 1. What shows, and why a contest shows a heart

First match wins (`useScoreboardLogo`):

1. **The contest's own logo** ([contest-logo.md](contest-logo.md)).
2. **The edition's logo**, while the contest still is that edition
   (`isStillTheEdition`): its name is the series' default, its year the
   edition's (either may be empty), and its host that year's host.
3. **The host's heart.**

So another name, year or host brings the heart back at once, and so does Next
year. Countries, stages, votes and the theme don't count. Saved contests,
other fans' contests, Replay the real show and What if… follow the same rule.
There's no logo for Eurovision 2027, Junior 2026 and Asia: hearts.

A logo that can't load (offline, not uploaded yet) gives the heart too, until
the connection is back.

**One setting** in Settings → Scoreboard, "Beside the contest's name", over two
synced keys: "Host's flag" (`showEditionLogos` off) is exactly the look from
before. "Nothing" (`showHostingCountryLogo` off) hides the edition's logo with the heart. Neither
hides a contest's own logo.

**An edition's logo is only ever drawn.** It's never saved, copied, uploaded
or offered as "last year's logo". Code that keeps a contest's logo reads
`useContestLogo` or the store; only code that draws one uses
`useScoreboardLogo`.

## 2. Where

| Place | How |
|---|---|
| Header, qualifiers before the first pick | `HostingLogo` (`SimHeader.tsx`) |
| Contest card | `ContestCard`; its button still says "Add a logo" |
| Contest picker, its button, the start screen | `PickerMark`, from **2004** on in both series (`getPickerLogo`): most older logos are too detailed for a tile |

Hearts stay in the classic layout, library cards, share images, Graphics,
quick select, national finals, seasons, trivia and the calendar. History
shows the whole logos (`EditionLogo`, [history.md](history.md) §3).

**Drawing** is `ContestLogo` with the same sizes (`LOGO_LIMITS`), and:

- The contest's name always shows beside it, on phones too. The rule that
  hides it beside a wide logo is for a contest's own.
- So phones held upright cap its width: 88px, or 48px while a replay adds
  "real votes" (`editionPhone`, `editionReplayPhone`). With those, lines wrap
  only where they do beside a heart, in all nine languages.
- Pictures get rounded corners (`round`).
- Picker tiles on screens under 368px take logos no wider than a heart.

## 3. The files (`yarn edition-logos <dataset>`)

Of the dataset's 94 files about 40 are white boxes and 24 are pictures; at
46px most can't be read. The script fits them:

- empty margins and white paper cut off, white made transparent;
- pictures and tall logos **cropped to their symbol**, by hand: `CROPS`;
- the light backing for white boxes and dark logos (`needsLogoBacking`, with
  a few exceptions in `BACKING`).

It writes WebPs in two sizes, `l/` (480×220, about 1.8 MB in all) and `s/`
(120×72, the picker, 0.4 MB), and `src/editionLogos/logos.generated.ts`:
proportions, backing, corners and a version for the URLs.

**They're on R2**, bucket `douzepoints-assets`, prefix `editions/logos/`, so
they stay out of the public repo and the apps' bundles. The owner uploads the
folder (`Cache-Control: public, max-age=31536000, immutable`; the version
query busts caches). `NEXT_PUBLIC_EDITION_LOGOS_URL` overrides the address,
for a folder served locally.

**Adding a year's logo:**

1. Put `<year>.png` into the dataset's `images/logos/senior` (or `junior`).
2. Run the script and look at the result in `l/`. If the symbol is small, add
   a line to `CROPS` and run it again.
3. Commit the generated file; the owner uploads the folder.
4. `editionLogos.test.ts` lists the years without a logo: take it out.

## 4. Trademarks

The logos are the EBU's. The owner accepted on 2026-12-30 that they show by
default, cropped. See [store-submission.md](store-submission.md) §4.
