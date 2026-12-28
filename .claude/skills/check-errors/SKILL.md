---
name: check-errors
description: Check the production crash and error reports (the backend's `errors` collection, app crash reports, Play vitals) since the last check, update the production-errors tracker in .scratch/production-errors, and rank what's worth fixing by priority and effort. Use when the owner asks to check recent errors, crashes or the DB's error reports, to update the error tracker, or what to fix next.
---

# Check production errors

Paths are relative to the frontend package, `eurovision-scoreboard/`; the backend is the sibling `douze-points-backend/`. The skill is also linked into the monorepo root's `.claude/skills/`, so in a session started at the root, run commands from `eurovision-scoreboard/`.

The tracker's rules are in `docs/agents/issue-tracker.md` (section "Production errors"). The tracker itself is `.scratch/production-errors/`: `spec.md` (how to check, what isn't a crash, dated snapshots, newest first) and one ticket per crash group in `issues/NN-<slug>.md`. It is gitignored, so it can name devices and numbers. Never copy report contents into anything that leaves this machine.

**The database is read-only here.** Never delete or update `errors` documents unless the owner asks for exactly that in this conversation (deleting noise has been done before, each time with the owner's OK and a backup first).

## 1. Read where the last check left off

- `spec.md`: the "How to check" list (especially what's **not** a crash and how to dedupe) and the newest snapshot: its window end is this check's start.
- Every ticket's `Status:` line and its newest comment, so you know what each one is waiting for: a deploy, a live update, a store build, a "next check: look for X".
- The auto-memory note `recurring-errors-tracker.md`, if present, for recent context. Check what it says against the tracker.

## 2. Pull the reports

The scripts are in this skill's `scripts/` folder. They read `MONGODB_URI` from `../douze-points-backend/.env` and use the backend's and frontend's `node_modules`. Write dumps to the session scratchpad, never into the repo.

```bash
S=<scratchpad>
node .claude/skills/check-errors/scripts/dump.mjs <window start ISO> $S/errors.json
node .claude/skills/check-errors/scripts/summarize.mjs $S/errors.json [--from ISO] [--to ISO]
node .claude/skills/check-errors/scripts/vitals.mjs 14        # Play crash/ANR per day
```

`summarize.mjs` prints the groups (reports / sessions / devices, not-crash groups starred), sessions per day by the day they **ended**, delivery problems (duplicates, late reports, `reportId` coverage), the iOS and Android breakdowns, the crumbs that recent fixes added, and the website reports with their first frames.

For a website crash with a minified stack, resolve it **before the next website deploy** (old chunks 404 after one):

```bash
node .claude/skills/check-errors/scripts/resolve-stack.mjs <chunk URL> <line:col> [<line:col> …]
```

Resolve the `component` frame too: it names the component that threw. App stacks (`capacitor://localhost/…`, `https://localhost/…`) can't be resolved from prod, but the same code usually has a website twin.

If something the summary doesn't cover matters (a new message, an odd cluster), read the documents themselves with a short `node -e` over the dump. `generalInfo.previousSession` holds the app's context, load and crumbs, and `generalInfo.recentStoreUpdates` holds the website's last store writes. Docs for the fields: `docs/native-apps.md` §14.

## 3. Read the numbers right

- **Sessions, not reports.** One crash can arrive several times (ticket 12). `summarize.mjs` dedupes by `generalInfo.reportId`, or user agent + `previousSession.startedAt` + message for older bundles. "Stored twice despite one" above 0 means the backend's dedupe isn't deployed.
- **Date a crash by `previousSession.lastSeenAt`**, not `createdAt`: queued reports can arrive weeks late. `userDetails.appBundle` is the bundle that *queued* the report.
- **Website crash-page reports** are one per browser per error (a full crash page each). App reports are one per crashed session.
- **Not crashes** (keep them out of the ranking; the list in `spec.md` wins if it differs): iOS `web content process ended` where `previousSession.bundle` ≠ `userDetails.appBundle` (a live-update switch), `Could not save '<key>' to localStorage`, `Board fit loop stopped (phone)`, `Live update rolled back`, `DOM repaired: …`, and Mac-sized iOS sessions idle in the hub for hours (the app closed or the Mac asleep).
- **Fix checks:** for each ticket marked done, compare its group before and after the deploy or bundle that carried the fix, matched by `appBundle` or by date for the website. A group at 0 after the fix confirms it; still there means look again. Missing crumbs can be good news: `safe:` crumbs only show when a safe launch crashed again.
- Compare per-day rates with the last snapshot, not raw totals: windows differ in length. Check whether a jump lines up with a release (bundle), a WebView version, or a single repeating device.

## 4. Update the tracker

- **`spec.md`**: add `## Snapshot <today> (window <start> → <end>, <reports>, <sessions>)` **above** the previous snapshot, in the same shape as the others: a ranked table (`# | Group | Reports (sessions) | Devices | Ticket`), the per-day line, then a few bullets on what changed and why (new groups, fixes confirmed, trends, vitals). If the way to check changed (a new not-crash kind, a new field), update "How to check" too.
- **Tickets whose numbers moved**: append a dated comment (`<date>: …`) at the bottom with the new numbers, what they mean, and the next check. Change `Status:` when the evidence says so: confirmed fixed → `done (<date>, confirmed: 0 since <bundle/deploy>)`; came back → back to `needs-triage` with the evidence. Labels are in `docs/agents/triage-labels.md`.
- **New groups worth tracking**: a new ticket `issues/<next NN>-<slug>.md` with `Status:` and `Repo: frontend | backend | both` lines, the evidence (counts, devices, crumbs, resolved frames), suspects and next steps. Skip one-offs from bots, TVs and very old browsers; mention them in the snapshot's "ignore" row.
- If the tracker's layout or rules change, keep `docs/agents/issue-tracker.md`'s "Production errors" section in step.
- Update the auto-memory note `recurring-errors-tracker.md` with anything a later check needs that the tracker doesn't hold (a gotcha in reading the data, a new recipe).

## 5. Report what's worth fixing

End with a short ranked table of the groups worth acting on, then one or two sentences per row on what the fix would be. Ask before building anything.

| # | Group | Sessions/day | Priority | Effort | Fix |
|---|---|---|---|---|---|

**Priority**: impact = how many people × how bad it is for each, adjusted for trend.

- **P1**: users are stuck or lose work: a crash loop, a crash on a common path (starting a show, the Grand Final, launch), the website's crash page on a common screen, or Play vitals near the bad-behaviour threshold (crash 1.09%, ANR 0.47%). Or anything growing fast.
- **P2**: a real crash on a less common path, or a recovered one users still notice (a reload, a lost export); one user hit repeatedly also lands here.
- **P3**: rare, old browsers, bots, background kills the app recovers from, noise worth filtering.

**Effort**, for this owner's setup (Claude builds, the owner tests by hand):

- **S** (≤ 2 h): the cause is known and the fix is local, a live update or a website deploy.
- **M** (half a day to a day): needs a diagnosis pass, both repos, or new diagnostics shipped first.
- **L** (days): needs a device repro, a native change and a store build, or depends on an upstream fix (WebView, iOS).

Also say what each fix needs to ship: a website deploy, backend first, `yarn live-update publish --mode <mode>` (never run it: suggest it, as in CLAUDE.md), or a store build. When the evidence isn't enough to fix something, the cheapest useful step is usually a diagnostic (a crumb, a context field) in the next live update. Say that instead of guessing a fix.
