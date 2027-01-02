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

## Voting

**Combined**:
A stage's voting mode where each country gives one set of points, half
from its jury and half from its televote, as at Eurovision 2009–2015.
_Avoid_: 50/50, mixed vote, merged vote

**Combined ballot**:
The one set of points a country gives on a combined stage, read out by its
spokesperson.
_Avoid_: merged ballot, total ballot

**Half**:
A country's jury result or its televote result on a combined stage. Its two
halves make its combined ballot; a country can also vote with one half
alone.
_Avoid_: part, side, component

**Points added**:
How Eurovision 2009–2012 joined the halves: each gives 12 to 1 to its top
ten, and the two scores are added.
_Avoid_: points sum, 2009 rule

**Ranks added**:
How Eurovision 2013–2015 joined the halves: each ranks every song, and the
two ranks are added, lowest best. A half's rank is its order of
preference, not a place on the scoreboard.
_Avoid_: rank sum, average rank, 2013 rule

**Voting data**:
One voting country's rankings and points on one stage, as eurovision.tv
publishes them: each juror's ranks, the jury's and the televote's. Worked
out from the ballots, never saved.
_Avoid_: voting breakdown, detailed results

**Country juror**:
One member of a country's jury in Voting data. Each country juror ranks
every song but their own country's; they are made up from the ballot,
never saved, and shown as Juror A, B, C…, never with names.
_Avoid_: juror (for this sense), jury member, judge

**Juror**:
A voter that isn't a country: a person or a group (a panel, a regional or
national jury), giving one jury ballot. A contest has one list of jurors;
its stages pick them by code, beside countries. Shown by name, with a
picture or initials.
_Avoid_: judge, jury member, custom voter

**Jury size**:
How many country jurors each jury has in Voting data, set per contest
(1–10; 7 for Eurovision from 2026, else 5).
_Avoid_: juror count, jury members

**Full ranking**:
A country's order of preference over every song it can vote for. A jury's
combines its country jurors' rankings; the top of it is the ballot.
_Avoid_: complete ranking, top 24

**Ranked songs**:
The songs a ballot gives points to, best first: the top of a full ranking.
_Avoid_: top ten, ballot order

**List first**:
A voter's lower points shown as a list of their own in the board's place
before they land on it and the 12 follows, as at Eurovision. The default for
presentations and for Random's whole vote.
_Avoid_: lower points reveal, points screen

**Intro before each vote**:
A title card with the name of whoever votes next, in the board's place, before
their points. On in presentations.
_Avoid_: postcard (Eurovision's clips before the songs), splash, country intro

**Flag parade**:
Every entry of a stage on a card of its own before the first points: number,
name, artist and song. A presentation's first step before a final.
_Avoid_: intro (that's before a vote), line-up, opening

**Look** (of the intro):
How the intro and the flag parade's cards are drawn: Bands or Heart. Every theme has its own; Settings can
pick one for all of them ("Intro style" in the interface).
_Avoid_: animation, theme

**Televote country by country**:
A televote where every country gives its own 1 to 12, voter by voter, as the
juries do. "Country by country" in settings.
_Avoid_: televote ballots, split televote, detailed televote

**Televote totals**:
The usual televote: each entry gets all its points as one number. "One total
each" in settings.
_Avoid_: normal televote, combined televote

**Results so far**:
The first places (or everyone) on a screen of their own in the board's place,
now and then during the jury vote, or a televote country by country.
_Avoid_: recap (that's the year recap, and Eurovision's song clips), standings

**Who can still win?**:
Near the end of a final's televote, the leader and everyone who can still pass
it, on a screen of their own. In code: contenders.
_Avoid_: finalists, favourites (that's the odds), top 4

**Televote animation**:
The theme's 12 points animation on a country's row as it gets its televote
points. Fans see it in settings as "Animate televote points".
_Avoid_: douze for the televote

**Popups during the vote**:
"New leader" and "12 points from …": the theme's board row under a title in
the voter's place for about three seconds.
_Avoid_: pop-up (the app spells it popup), toast, banner

**New leader**:
Whoever leads once a voter has given everything, if it isn't who led before
that voter.
_Avoid_: a lead that another of the same voter's points takes back

**Stop before the televote**:
After the last jury everyone's results show and the televote waits until it's
asked for. In a presentation it goes on by itself.
_Avoid_: pause, finish beat (the scale countdown's)

**Qualifiers screen**:
Who goes through from a finished stage, in its running order, in the board's
place until the fan goes back or on.
_Avoid_: qualifiers popup, modal (the classic layout's), results

## Results

**Tie-break**:
How the scoreboard ranks entries level on points: more televote points,
then points from more countries, then more 12s, 10s … down to 1s (both
counted in the televote, or the stage's only vote), then earlier in the
running order. The ballots only count once they're on the board.
_Avoid_: tiebreaker order, countback (for the whole chain)

## Shared flag

**Shared flag**:
The one flag every entry of a list has, as in a national final. Such lists
leave it out and show songs.
_Avoid_: same flag mode, national final rows

**Name card**:
An entry's name and song filling a box its flag would.
_Avoid_: title card (that's the intro before a vote), tile

## Final reveal

**Final reveal**:
The Grand Final moment when every country but one has its televote, and the
scoreboard gives way to a head-to-head between the leader and the last
country, ending in the winner.
_Avoid_: final televote reveal panel, winner reveal, showdown

**Reveal style**:
How the final reveal is drawn: **Ladder** (the last country climbs a column
of places towards the leader), **Bar** (the last country's points fill a
bar towards the leader's mark) or **Side by side** (the two next to each
other, only their numbers to compare). Ladder is the default.
_Avoid_: gauge, split screen as its name (the qualifiers have one), reveal
variant, reveal mode

**Last points**:
The last country's televote in the final reveal. Side by side they **count
up** or come **all at once**, after a pause.
_Avoid_: final points, instant reveal

**Winner popup style**:
How the winner popup shows the winner: **Raised flag** (a waving flag on a
pole) or **Scoreboard row** (the winner's own board row with the flag behind
it). Raised flag is the default.
_Avoid_: winner card, winner screen, winner modal variant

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

## Contests

**Contest logo**:
A contest's own image in the place of the host's heart: on the scoreboard,
the contest card and the library card.
_Avoid_: emblem, brand, icon

**Edition logo**:
The logo a real edition had, in the place of its host's heart: on the
scoreboard, the contest card and in the contest picker. Shown while a contest
still is that edition. A contest logo comes before it.
_Avoid_: official logo, year logo

**Brand mark**:
The app's own heart and name on the scoreboard, for people watching a stream
or a recording. Fans see it in settings as "the DouzePoints logo".
_Avoid_: logo (on its own), watermark

**Banner** (of a contest):
An optional image behind a contest's library card, cropped to fill it. Apart
from the contest logo: a contest can have both.
_Avoid_: cover, header image

## Themes

**Background image**:
The still picture behind the app for a theme. Every theme has one; when the
theme also has a background video, the image is that video's still and
stands in for it wherever the video doesn't play.
_Avoid_: wallpaper, backdrop, poster

**Phone image** (`backgroundImagePortraitUrl`):
An optional second background image a custom theme shows on portrait
screens (phones, tablets held upright, narrow windows) instead of its
background image. Without one, the background image shows everywhere.
_Avoid_: mobile background, portrait background (in UI copy)

**Background video**:
An optional silent, looping video a custom theme can play behind the
simulation instead of showing its background image. It plays only while the
simulation is on screen.
_Avoid_: animated background, video wallpaper, live background

**Background music**:
The looping audio a custom theme can play while the simulation runs.
_Avoid_: background sound, simulation background

**Sound moment** (`ThemeSoundEventId`):
A point in a show where the theme can play a sound: 12 points, the flag
parade, the winner. There are 14, background music among them.
_Avoid_: sound event, sound slot (in UI copy)

**Library sound**:
A clip in the sound library, chosen by the admin and stored as the library's
own copy, for any theme to use. Its label is its moment and year ("12 points
2025"), not a title.
_Avoid_: official sound, preset sound

**Sound set**:
Library sounds for several moments that belong together, used in one go.
_Avoid_: sound pack, sound theme

**Sound suggestion**:
A fan's offer for an official theme's sounds: the sounds of a theme of their
own, or single sounds swapped for others from the library. The admin approves
one; the fan is credited in the sound panel.
_Avoid_: sound request, sound submission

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

**Picked stage**:
A stage whose qualifiers the fan picks (or Choose randomly) instead of
awarding points: Settings' "Pick the qualifiers yourself" (also "Just pick
the 10 qualifiers" on the board), or a stage's own Pick the qualifiers switch,
as an official lineup sets for an online wildcard. A stage that sends nobody on (a final) is never picked.
_Avoid_: pick mode stage, skipped stage

**Final** (of a contest):
The stage that sends nobody on, whatever it's called (`GF` in Eurovision,
`F` or `SF` in a national final): its entries are never shown as not
qualified.
_Avoid_: Grand Final (for a national final's), last stage

**Quick result**:
A contest's or stage's full result from the vote engine, without watching
it. It can still be watched afterwards with the same votes.
_Avoid_: skip, instant result, auto-simulation

**Lineup suggestion**:
One of a fan's contests, public or private, offered as the real lineup of a
real country's show, for the admin to make official.
_Avoid_: submission, candidate, nomination

**Real setup**:
How an edition's real show was set up: its countries, stages, voters and
their order, running order, voting system and points. An unchanged edition
starts with it; the votes are always new.
_Avoid_: official setup (official is the admin's label), preset

**Your version**:
An edition whose real setup the fan changed. Odds, songs, names, flags and
the theme don't count.
_Avoid_: custom contest (that's any contest of the fan's own), modified

**Set up … first**:
What the arrow on Start and Continue offers: a stage's setup (running order,
voters, odds, general) before it starts. The buttons themselves go straight
to the show.
_Avoid_: order and voters (its old name), stage setup (in the interface),
advanced

**Start screen**:
What a new fan sees first: a real contest ready to start, or their own.
_Avoid_: onboarding, welcome screen, home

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
Rounds of generated questions, the Trivia tab beside Today, Road and Years.
_Avoid_: trivia (that names the whole feature)

**Quiz round**:
Ten Quiz questions from one seed and year filter, easiest first, each
worth its place on the points ladder (1 to 12, 58 at most). Kept on the
device until it's finished or another starts; a `?quiz=` link replays it.
_Avoid_: game, quiz (that's the tab), level (that's the daily's)

## History

**History**:
The part of the app where every real Eurovision (since 1956) and Junior
Eurovision (since 2003) edition can be looked up: results, songs, ballots.
Opens over the scoreboard; its pages have URLs under `/history`.
_Avoid_: library (the Themes, Contests and national final libraries), archive

**Edition**:
One real contest of a series in a year (Eurovision 2024, Junior Eurovision
2016), with its stages and results. A user's contest of that year is not an
edition.
_Avoid_: year page, show

**Yours**:
History's third place: the signed-in fan's own finished contests, with a page
each, their countries and records. Private.
_Avoid_: archive, my history, editions (those are the real contests)

**Contest strip**:
A country's page in Yours: a row of cells, one per contest, coloured like the
year strip.
_Avoid_: year strip (one per year)

**Entry view**:
One entry of an edition in History: the side panel on wide screens, the sheet
on phones.
_Avoid_: entry page, detail

**Meeting**:
In History, a round where one country voted and the other competed: what two
countries' votes are averaged over (from 1975; jury and televote from 2016).
_Avoid_: encounter, duel

**Year strip**:
A country page's row of cells, one per year of the series, coloured by the
result (won, top 5, top 10, final, didn't qualify, disqualified, absent).
_Avoid_: timeline, heatmap

**Fact**:
In History, something remarkable about an edition, an entry or a country that a
rule works out from the data ("won again after 48 years"). Shown under "Worth
knowing".
_Avoid_: trivia (that's the game), fun fact

**Story**:
In History, a researched line about an edition that the data can't say, with
its source, approved by the owner. Comes before the facts.
_Avoid_: fact, article

**Fans vs reality**:
An entry's real place next to its average place in fans' contests on
DouzePoints built from that edition's lineup (saved real shows and What if…
left out); the entry's Fans line and the edition's Fans view.
_Avoid_: fan ranking, community score

## Your year

**Year recap**:
A signed-in fan's look back at one calendar year in DouzePoints, built from
their own contests and content, private unless they show it on their profile.
_Avoid_: wrapped, year in review (in code)

**Call**:
One fact of a year recap shown in the voter window: a picture, a title and
caption, and one line, like a jury spokesperson's call.

**Personality label**:
The recap's title for the fan ("The time traveller"), picked by rules from
what they chose, never from simulation outcomes.

**Blurb**:
A sentence Claude wrote for one call of a year recap, kept only when it passes
the server's fact check; otherwise the call keeps its template line.

## Graphics

**Design**:
A picture a fan makes in Graphics and can publish for others to fill in.
_Avoid_: template, graphic, artwork

**Our design**:
One of the 12 the app brings: it fills itself in from the open contest and
follows the fan's choices until it's opened in the editor.
_Avoid_: template, starter (only Blank, Results, Running order and Stats)

**Copy**:
A design made from one of ours, a fan's own from then on. It no longer changes
with ours.

**Choice**:
Something one of our designs' pages offers that isn't in the document, such as
its shape or message.

**Points scale**:
The ten bars behind our designs, as long as the points a country gives
(12, 10, 8, 7 … 1).

**Country field**:
The one choice on a design's page that fills everything belonging to an entry:
its flag, name, artist, song, number and points. In the form it's called
"Country".
_Avoid_: country selector, entry field

**Part**:
An element of a design the Country field fills.
_Avoid_: slot, placeholder

**Make all**:
Making a design's picture for everyone in the open contest at once. In the
interface the pictures are just "26 pictures".
_Avoid_: set, series, batch

**Shared** (Make all):
What every picture has in common: everything the form has but an entry's own
photo, texts and message.

**Open contest**:
The contest in the app now, also while it's still being set up. Never the
sample rows shown while nothing is running.
_Avoid_: active contest, current contest

**Our picks**:
Designs the owner chose for the first row of Community, the newest pick first.
_Avoid_: featured, editor's choice

**Type**:
What a design is about (Voting recap, Winner, Results…), suggested by the app
and set by its maker. Fans filter Community by it.
_Avoid_: category, tag, kind (code only)
