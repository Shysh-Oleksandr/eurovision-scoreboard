---
name: write-updates-entry
description: Write the What's new (updates list) entry for today, or a given date, in src/components/feedbackInfo/data.ts from the changes made since the last entry. Use when the owner asks to write down, log or announce their improvements in the updates list, What's new, or changelog.
---

# Write the updates list entry

The updates list is `WEBSITE_UPDATES` in `src/components/feedbackInfo/data.ts`, shown in Feedback → What's new on the website and in the apps. Its newest entry also lights the feedback button's dot and, in the apps, shows the one-time What's new toast (`LATEST_UPDATE_KEY`: the entry's id or date, `updateKey.ts`).

Paths are relative to the frontend package, `eurovision-scoreboard/`. The skill is also linked into the monorepo root's `.claude/skills/`, so in a session started at the root, run commands from `eurovision-scoreboard/`. The backend is the sibling `douze-points-backend/` (its own git repo).

## 1. Find the window

- Read the top of `WEBSITE_UPDATES`: the newest entry's date and items. Anything listed there is already announced: never repeat it.
- The window runs from that entry's date to today (or the date the owner named). If an entry for the target date already exists, even as a `'<list></list>'` placeholder the owner left, fill or extend that entry instead of adding a second one.

## 2. Collect what changed

Work is often left uncommitted for days, and parallel sessions share the trees, so look at all of these in both repos:

- `git log --since=<last entry date> --format='%h %ad %s' --date=short` (frontend and backend).
- `git status --short` and `git diff --stat` / `git diff --cached --stat`: new files and folders usually name the feature.
- `git diff [--cached] messages/en.json` (plus the same for commits in the window): new and changed UI strings are the best map of what a user will see, and give the exact labels to quote.
- For settings, `src/components/settings/general/model/settingsModel.tsx`: which category a new setting lives in. Name it the way the UI does, from `messages/en.json` (for example `settings.general2.effects` = "Effects & motion").
- The auto-memory notes (`MEMORY.md` index and the files it points to) dated in the window: they say what each feature is, when it was built, the owner's decisions, and what's held back (a store build, a parked branch, a backend deploy). Use them to date work and to word it, but check against the code.

Something built before the last entry but not mentioned in it, or finished in the window, belongs in this entry.

## 3. Decide what goes in

- User-facing changes only. Leave out docs, tests, scripts, dev pages (`/dev/*`), refactors, admin, CI, store listings.
- Small fixes and polish fold into a closing "Bug fixes & small improvements" item; don't list them one by one.
- Features hidden behind a flag, parked on a branch or waiting for a store build: leave them out, or word them for where they really work (e.g. "to the iPhone and iPad app" when Android waits for a store build). Say which in your reply.
- Biggest and most visible first (new animations, themes, redesigns, features), then settings and smaller features, then the bug fixes item.

## 4. Write it

Format, matching the 2026-12-28 entry (types in `feedbackInfo/types.ts`):

```ts
  {
    date: 'YYYY-MM-DD',
    features: [
      {
        title: 'Flag parade',
        text: 'A final’s presentation now opens with every entry on its own card…',
        setting: { category: 'voting', id: 'flagParade' },
      },
    ],
    also: [
      { text: 'Share images can show where each country goes next in place of its points' },
      { text: 'Bug fixes & small improvements' },
    ],
  },
```

People scan this list, so keep it short: about 25 words a feature, one line for the rest.

- **`features`**: the 4–6 changes most people will want to know about. `title` is the feature's name in 2–5 words, sentence case. `text` is one or two sentences (three short ones at most) with full stops: what it does, then how to start it when that isn't obvious.
- **`also`** ("Also new"): everything else, one sentence each without a full stop, "Bug fixes & small improvements" last.
- **Settings are links, not directions.** Never write "in Settings → …": give the item a `setting` (the category and item id from `settingsModel.tsx`) and it gets a translated link that opens Settings on that row. `updateKey.test.ts` fails on an id that doesn't exist. Don't list a setting's options either: they're on the other side of the link.
- Leave out what people find by using the feature (how to skip it, every option, edge cases).
- A day with a single small change can be a plain `title` instead (`title: 'Added the ESC 2027 lineup'`), or `also` alone.
- No markup in `features` and `also`. Entries before 2026-12-25 keep their `<list>` text in `title`; don't convert them.
- English only (the list isn't translated). Use typographic apostrophes (`’`) like the messages, straight double quotes for UI labels ("With video"), British spelling as in the UI ("colours"). Never U+00A0 (the 2026 theme's font draws it 25em wide).
- An entry is known by its date (`updateKey`), so rewording it, or adding to it, after it shipped announces nothing. To bring back the dot and the apps' toast for a second batch on the same day, give the entry an `id: 'YYYY-MM-DD-2'`.

## 5. Check and report

- `npx prettier --check src/components/feedbackInfo/data.ts`, `npx eslint src/components/feedbackInfo/data.ts` and `npx vitest run src/components/feedbackInfo`. A cSpell note on British spellings is fine.
- Don't touch `OLD_WHATS_NEW`. If an `UPCOMING_FEATURES` item has now shipped, suggest removing it rather than removing it yourself.
- Reply with the items as written, then the calls you made: what you left out or reworded and why, and anything credited to a different day.
- End with the live-update line from `CLAUDE.md` ("Releasing to the apps"): the entry ships in the native bundle with the features it announces, so pick the mode for those features, and name what must happen first (backend deploy, commit). Never run `yarn live-update publish` or `store` yourself.
