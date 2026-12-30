# Contest logo

A contest's own logo takes the place of the host's heart (or its edition's
logo, [edition-logos.md](edition-logos.md)) on the scoreboard,
the setup's contest card and the library card. Spec and decisions:
`.scratch/contest-logo/`. Code: `src/contestLogo/`; backend:
`douze-points-backend/src/contests/contest-logo.ts`.

## 1. Logo and banner

A contest can have both, each optional:

- **The logo** shows everywhere in §2.
- **The banner** is the library card's cropped background, behind the logo or
  the heart (and Graphics' `contest:logo` when there's no logo). It's older
  than logos. `BannerField`, last in the dialogs' More details, uploads the
  image as it is, up to 1.5 MB.

```ts
logoUrl?: string;
logoDisplay?: { aspect: number; backing: boolean; showName?: boolean };
bannerUrl?: string;
```

**Where the banner is stored.** Before logos it was `logoUrl`, and it still is
while the contest has no logo: `logoUrl` without `logoDisplay` is a banner.
Beside a logo it's `bannerUrl`. So nothing was migrated, and app versions that
only know `logoUrl` still show, add and remove banners. The server moves it
when a logo is added or removed (`imagesOf` / `imageFields`). In the app, read
it with `bannerOf`, never `logoUrl`, and pass a contest's images on together
with `contestImages`.

A copy (Save a copy, Next year, Make it yours) never takes the banner over.

## 2. Where and how it shows

- **`useContestLogo()`** is the open contest's own logo or null. What's drawn
  is `useScoreboardLogo()`: without one of its own, a contest that still is
  its edition shows the edition's ([edition-logos.md](edition-logos.md)). The device's own
  (§4) comes before the saved one; an image that can't load gives null until
  the connection is back, so the heart returns by itself.
- **`ContestLogo`** draws it whole in the largest box its `LOGO_LIMITS`
  allow. `logoBox` sizes the box from `aspect` before the image loads, with
  the backing counted in: the header is as tall as before (46px desktop,
  44px phones, 40px on a phone's side), so the board never moves.
- **The contest's name** (`showsContestName`): hidden when the logo is at
  least 1.5 times as wide as tall, shown otherwise; `showName` overrides it.
  Next to a logo that wide, phones held upright always hide it: the title
  would take three or four lines. Hidden means `sr-only`. The stage's name
  always shows.
- **The backing** is History's rule for dark logos (`needsLogoBacking`,
  docs/history.md §3), measured on the picked image.
- "Show hosting country logo" off hides the heart, not a logo.
- The heart stays in the classic layout, season tiles, country pickers and
  share images.

| Place | Component |
|---|---|
| Header, qualifiers before the first pick | `HostingLogo` (`columnLayout/SimHeader.tsx`) |
| Contest card | `ContestCard` |
| Library card | `ContestListItem` |
| Graphics `contest:logo` | `ImageElement` (the device's logo, then `logoUrl`: the logo, else the banner) |

## 3. Preparing an image (`prepareLogo`)

In the browser, when it's picked: PNG, JPEG, WebP or SVG up to 10 MB →
transparent margins cut off → at most 1024px → `aspect` and `backing`
measured. SVGs are drawn to an image: one without a size gets it from its
`viewBox` first (`sizedSvg`; Firefox draws nothing otherwise). Encoding is
shared with flags (`helpers/encodeImage.ts`). Safari has no WebP encoder, so
a detailed PNG is scaled down further until it's under the server's 2 MB.

## 4. Before the contest is saved

- **`draftLogo`** in `generalStore` (persisted) is a logo only this device
  has: an image (`{ kind: 'image', key, display }`, the data URL itself in
  IndexedDB `appAssets` under `contestLogo:…`, `draftImages.ts`), or another
  contest's to copy (`{ kind: 'copy', fromContestId, url, display }`).
- **It goes with the open contest:** `setYear` and `setActiveContest` with
  another contest (or null) clear it, and so does loading a contest. Restart
  and leaving the show don't. Images nothing points at are deleted when the
  next one is stored.
- **Where it's set:** the contest card's heart or logo is a button. On the
  user's own saved contest it opens Edit details at the Logo field.
  Otherwise it opens `LogoDialog`: the same `LogoField`, signed in or not.
- **Saving uploads it** (`attachLogo`), after the contest exists, so it never
  throws: a failed upload keeps the draft and a toast says so, and the next
  Save sends it. Everything that creates or saves an open contest calls it:
  `CreateContestModal`, `useSaveOpenContest`, `NextYearModal`,
  `makeItASeason`. **A new way to create a contest must too.**
- **Seasons:** a season's contest that isn't on the account can't have one
  (the field says why). Making an unsaved contest a season while signed out
  or offline drops its draft logo.

## 5. Copies and Next year

- **Save a copy / Save as a new contest** start with the original's logo and
  copy it on the server (`POST /contests/:id/logo/copy`), a file of its own:
  deleting a contest deletes its logo.
- **Next year starts without a logo.** "Use last year's logo" in its dialog is
  off every time, and only there when this year's logo is on the scoreboard.
  Ticked, it becomes the new contest's `draftLogo`; either way it's kept as
  `NextYearChain.lastLogo` for the same button in the new contest's empty
  Logo field.
- A logo that's gone by the time it's copied (its contest deleted, or made
  private) answers 404: the contest is saved without it and a toast says so.

## 6. Backend

| Route | |
|---|---|
| `POST /contests/:id/logo` | multipart `file` + `display` (JSON). Without it (older apps) the image is the banner |
| `POST /contests/:id/logo/copy` | `{ from }`: public or the user's own, else 404 `logo_not_found` |
| `DELETE /contests/:id/logo` | the banner stays; without a logo it removes the banner (older apps) |
| `POST /contests/:id/banner` | multipart `file`; the logo stays |
| `DELETE /contests/:id/banner` | |
| `PATCH /contests/:id` | `logoShowName`: true, false, null (automatic) |

Uploads (seasons' logos too) are at most 2 MB and named by their bytes
(`storage/image-format.ts`, shared with flags): no renamed files, no SVG with
scripts. SVG stays accepted for older app versions.

Tests: `src/contestLogo/*.test.ts`, `CreateContestModal.test.tsx`, backend
`contest-logo.spec.ts`.
