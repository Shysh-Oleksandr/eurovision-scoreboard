# Issue tracker: Local Markdown

Issues and specs for DouzePoints live as markdown files in `.scratch/` at the root of this repo (`eurovision-scoreboard/.scratch/`). It holds backend (`douze-points-backend`) tickets too: there is no separate tracker in the backend repo. `.scratch/` is gitignored, so issues stay on this machine and never reach the public repo.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Each issue file also has a `Repo: frontend | backend | both` line next to `Status:`, saying which repo the work touches
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed).

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.

## Production errors

Crash and error triage lives in `.scratch/production-errors/` (the `check-errors` skill, `.claude/skills/check-errors/`, runs a check end to end): `spec.md` holds how to check (the prod `errors` collection, source maps, Play vitals), which report kinds aren't crashes, and the latest ranked snapshot. Each crash group worth tracking is a ticket in `issues/`. On each check, add a new dated snapshot table to `spec.md` and a dated comment on the tickets whose numbers moved. Groups and fixes before 2026-11-17 are in the "DouzePoints recurring errors" Claude Doc linked from `spec.md`.
