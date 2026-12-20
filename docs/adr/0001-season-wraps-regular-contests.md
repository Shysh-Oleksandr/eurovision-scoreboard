# A season wraps regular contests

A season is a thin record (name, year, logo, its main contest, and each country's selection and entry) over ordinary saved contests: every national final and the main contest is a full `Contest` with its own snapshot, stages, theme and results. We chose this over one season document holding every contest because saving, loading, the 1 MB limit, Replay, stats, share images and the graphics studio then work unchanged, and switching contests in a season is just "save the open one, load the other" through the existing snapshot path.

## Consequences

- Contests gain `seasonId` and a role (main or national final). National finals stay out of global country leaderboards, entry stats, Community lists and contest counts.
- A season's visibility, copying, sharing and deletion have to cover its contests too.
- `ContestSeason` in code: `season.ts` already belongs to the winter effects.
