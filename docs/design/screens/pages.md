# Design: pages outside the scoreboard

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Error page (`app/error.tsx`)

**One sentence and Reload.** It says what is safe, not what broke. In the fan's
own theme, flat on `--p-950`, no card, no icon.

- **It uses no shared parts and no store in render**: the crash may come from
  one. Plain buttons with the `dp-*` classes, `<details>`, stores read only for
  the report and each inside a `try` (`error.test.tsx`). Keep it so.
- **It renders inside the root layout**, so it has no `<html>` of its own (that
  one used to force the 2022 theme on the whole page).
- **Reset asks in place**: the question takes the buttons' place, says what goes
  from the device, and its red button is further down than the one before it, so
  a double tap can't reach it. It clears all of localStorage on purpose: it's
  the last way out of a crash that keeps coming back.
- The error itself is folded, with Copy (the text and the device).

## No page here (`app/not-found.tsx`, `views/NoPage.tsx`)

An address without a page (404): the error page's look, one sentence and the
way home, in the fan's language.

## About, Privacy, Terms (`views/legal/LegalPage.tsx`)

**Pages to read**, English only, on the website. One 700px column of 15px text
on the flat page: no card, no lines under headings.

- The app's icon and name on top lead home. No Back: the pages mostly open in a
  tab of their own. The other two pages are linked at the end.
- About is written for fans, as "I". Its "If you sign in" part also answers
  Google's sign-in review (what the app does, the data it gets, Limited Use):
  keep those facts when editing, in step with the privacy policy.
- `/about` is the App Store's support URL, so Contact stays on it
  (docs/store-submission.md). `#credits` is what the flags' licences ask for.
- Restyling never touches the words of Privacy and Terms.

## Admin (`app/admin/*`)

Only the owner sees these, in English: the shared parts as they come, no design
of their own. A flat page like `/admin/sounds`: the title with `Segmented` or
`SegmentedTabs` beside it, then the content. Deleting asks with
`useConfirmation`, never the browser's `confirm()`.

- **`layout.web.tsx` holds what they share**: the admins-only check, the bar
  with every admin page and the scroller under it. A page renders its `<main>`
  only. Add a new page to the layout's `PAGES`.
- The bar's current page has an accent line under it, so it doesn't look like
  the page's own tabs (the segmented well).
