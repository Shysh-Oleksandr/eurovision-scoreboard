# DouzePoints

A Eurovision-style scoreboard simulator: people set up a contest, run its
stages and watch the votes come in. This glossary covers the frontend and
the backend.

## Simulation controls

**Keyboard shortcut**:
A key or key combination that runs a simulation action (Random, Undo, open
Setup…). Each action has a default, and people can change it or turn
shortcuts off in settings.
_Avoid_: hotkey, keybinding, accelerator

**Shortcut hint**:
The small gray text on a button, menu row or tooltip that names the button's
keyboard shortcut. Only shown on the website with a mouse or trackpad.
_Avoid_: key label, keycap, badge

## Results

**Tie-break**:
How the scoreboard ranks entries level on points: more televote points,
then points from more countries, then more 12s, 10s … down to 1s (both
counted in the televote, or the stage's only vote), then earlier in the
running order. The ballots only count once they're on the board.
_Avoid_: tiebreaker order, countback (for the whole chain)

## Final reveal

**Final reveal**:
The Grand Final moment when every country but one has its televote, and the
scoreboard gives way to a head-to-head between the leader and the last
country, ending in the winner.
_Avoid_: final televote reveal panel, winner reveal, showdown

**Reveal style**:
How the final reveal is drawn: **Ladder** (the last country climbs a column
of places towards the leader) or **Bar** (the last country's points fill a
bar towards the leader's mark). Ladder is the default.
_Avoid_: gauge, reveal variant, reveal mode

**Leader**:
The country first on the scoreboard among those that already have their
televote, when the final reveal starts.
_Avoid_: current winner, top country

**Last country**:
The one country still waiting for its televote when the final reveal starts.
_Avoid_: challenger, remaining country, pending country

**Points to win**:
The fewest televote points that would put the last country first,
counting a tie as won or lost the same way the scoreboard breaks ties.
_Avoid_: points needed, gap, target

**Place**:
A country's position on the scoreboard, 1 being first. The numbers on the
ladder are places.
_Avoid_: rank, position, standing

## Themes

**Background image**:
The still picture behind the app for a theme. Every theme has one; when the
theme also has a background video, the image is that video's still and
stands in for it wherever the video doesn't play.
_Avoid_: wallpaper, backdrop, poster

**Background video**:
An optional silent, looping video a custom theme can play behind the
simulation instead of showing its background image. It plays only while the
simulation is on screen.
_Avoid_: animated background, video wallpaper, live background

**Background music**:
The looping audio a custom theme can play while the simulation runs.
_Avoid_: background sound, simulation background

## Calendar

**Calendar event**:
A dated moment fans count down to: a national final, a song reveal, the
Eurovision final, a fan contest's results show. Called just "event" in the
interface; in code always `CalendarEvent`, since "event" also names the
contest being simulated.
_Avoid_: countdown (that's what the row shows), show (stages are shows)

**Official**:
An admin's label for the one event or lineup fans should follow for a real
show. Fans never give it: they suggest a lineup, and the admin picks one.
_Avoid_: verified, checked, confirmed

**Real show / Fictional**:
Whether an event (or a contest's lineup) belongs to a show that happens in
the real world, or to a fan contest or something made up.
_Avoid_: official (that's the admin's label)

**Official layer**:
The upcoming official events the setup's row adds by itself, beside the
fan's own saves: the next five, all, or none.
_Avoid_: defaults, suggestions

## Seasons

**Season**:
A named set of contests for one year: one main contest and the national
finals that lead up to it.
_Avoid_: series, campaign, bundle

**Main contest**:
The contest a season leads up to. Its lineup is the season's list of
countries.
_Avoid_: main show, grand show, main event

**Selection**:
How a country picks its entry for the main contest: a national final or an
internal selection.
_Avoid_: pre-selection, NF (for both kinds)

**National final**:
A selection that is a contest of its own in the season, whose winner
becomes the country's entry.
_Avoid_: NF show, national show

**Internal selection**:
A selection where the country's entry is picked directly, with no contest.
_Avoid_: internal pick, direct entry

**Entry**:
The artist and song a country sends to the main contest.
_Avoid_: representative, act, winner (that's per contest)

**Contest entry**:
An entry that belongs to one contest only and lives in its snapshot, like a
national final's entries; "Save to my entries" copies one into the fan's
custom entries.
_Avoid_: imported entry (in UI text), local entry, temporary entry

**Withdrawn**:
A country taken out of the main contest during a season. Its national
final stays in the season.
_Avoid_: removed, disqualified (unless the story says so)

**Quick result**:
A contest's or stage's full result from the vote engine, without watching
it. It can still be watched afterwards with the same votes.
_Avoid_: skip, instant result, auto-simulation

**Lineup suggestion**:
One of a fan's contests, public or private, offered as the real lineup of a
real country's show, for the admin to make official.
_Avoid_: submission, candidate, nomination

**Official lineup**:
The admin's copy of a suggested lineup (entries, stages and voters, never
votes) that fans start their own contests from, credited to the fan who
suggested it.
_Avoid_: template, preset, verified lineup

**Official entry**:
The admin-approved artist and song a country really sends in a year, from a
fan's suggestion, that seasons start from instead of a made-up song.
_Avoid_: confirmed entry, real song (in code: the edition's songs)

## Trivia

**Daily puzzle**:
Guess the entry: one real Eurovision entry a day, the same for everyone,
that you find in six guesses with clues. Called "Guess the entry" in the
interface.
_Avoid_: daily quiz, challenge, wordle

**Level**:
One of the three daily puzzles: Easy (a top 10 since 2010), Medium (any
finalist since 2000) and Hard (any finalist from 1975 to 1999).
_Avoid_: difficulty, tier, mode

**Clue**:
One of the six facts a puzzle opens one at a time: the era and region, the
result, the year and host city, the song title's shape, the artist's
initials and the country. A miss or a skip opens the next.
_Avoid_: hint (the simulator's "hint" is the voting hint)

**Guess**:
An entry picked from the search to answer the puzzle, or a skip. Each shows
three marks: country, year and place.
_Avoid_: attempt, try

**Marks**:
The three small cells under a guess showing how close it was: filled is
right, ringed is close, quiet is off, and arrows point to where the answer
is.
_Avoid_: tiles, feedback squares

**Still fits**:
The level's entries that the open clues still allow (decade and region,
year, country), listed for the player to choose from.
_Avoid_: candidates, suggestions

**Top marks**:
The best single score an entry got in its final and the countries that gave
it: its 12 points, or its highest score when it got no 12. Shown on the
result.
_Avoid_: douze givers

**Streak**:
Days in a row with at least one finished daily puzzle, solved or not. It breaks only
when a whole day passes without one.
_Avoid_: win streak

**Road**:
Every Guess the entry puzzle on one path, easiest first, in chapters and
stages ("the road to douze points", the Road tab). Doesn't count for the
streak.
_Avoid_: course, journey, practice, campaign

**Chapter**:
One tenth of the road, named on the scoring ladder: "1 point" … "8
points", "10 points", "12 points". Reached when the next chapter opens.
_Avoid_: level (that's the daily's Easy, Medium and Hard), world

**Stage**:
About 20 road tiles that open together; the next stage opens when 15 of
them are finished, solved or not.
_Avoid_: lesson, round (the simulator's stages are a contest's semi-finals
and final; say "road stage" where both could be meant)

**Year board**:
One final since 1975 as a scoreboard with its places and points shown and
its countries hidden, filled row by row with clues and points (the Years
tab, "Complete the scoreboard"). Doesn't count for the streak.
_Avoid_: practice, level, lesson

**Quiz**:
Rounds of generated questions (the second release of Trivia).
_Avoid_: trivia (that names the whole feature)
