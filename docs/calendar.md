# Calendar

Fans save upcoming song contest moments (a national final, a song reveal,
the Eurovision final, their own fan contest's results show) and see them
count down in a row in the setup. Anyone signed in can create an event; an
admin marks the season's real ones **Official**. An event can link one of
its creator's public contests as its lineup, so **Simulate** opens that
lineup in the setup.

Spec, decisions and issues: `.scratch/calendar/` (local only). Mock:
`.impeccable/mocks/calendar.html`.

## 1. Words

- **Event** (`CalendarEvent`): one dated moment. In code never a bare
  `Event`: `EventStage` and the Event Setup modal already use the word.
- **Real show / Fictional** (`kind`): whether it happens in the real world.
  Only real, public events can be official. Contests carry the same choice
  (`Contest.kind`, optional) for Community's filter.
- **Official**: an admin's label for the canonical event of a real show.
- **Saved**: the fan's own list (a save row per user and event; signed out,
  ids on the device).
- **Pinned**: saved events kept at the front of the row.
- **Official layer**: upcoming official events added to the row without
  being saved: the next 5, all, or none.

## 2. Data (backend `src/calendar-events/`)

`CalendarEvent`: `userId`, `name` (1–100), `kind`, `flagCode` (a country,
drawn as its heart) or `imageUrl` (one of the creator's `/entry-flags`
uploads), `countryCode` (real events: the flag's, or picked for an image),
`startsAt` (UTC), `timeKnown` (false: `startsAt` is the day's midnight in
`timeZone`), `timeZone` (IANA), `endsAt?`, derived `until`, `lineup?`
(`contestId`), `isPublic`, `isOfficial`,
`officialAt`, `pinByDefault`, `lostOfficialAt` / `lostOfficialReason`,
`saves`. `CalendarEventSave` is `{ userId, eventId }`, unique.

- **`until`** (`computeUntil`): the end time, else 3 hours after a known
  start, else the end of the date's day. "Upcoming" means `until > now`:
  Community, Saved and the row only show upcoming events; Yours lists ended
  ones separately.
- **Creating saves it** for the creator (the count includes them).
- **The lineup** must be one of the creator's public contests, checked on
  every create and update.
- **The official guard** (`officialLossReason`): when the owner changes the
  date, time, end, lineup or visibility, or makes it fictional, an official
  event loses the label and "pinned for everyone", with `lostOfficialAt` and
  the reason. A rename or a new flag keeps it.
- **Limits:** 300 events per account (`event_limit`), 30 new a day
  (`event_daily_limit`, `RateLimitService`).
- **Zones the browser doesn't know** (`safeTimeZone`, `src/calendar/eventTime.ts`):
  every zone goes through it before `Intl.DateTimeFormat`, which throws a
  RangeError for an unknown one and used to take the page to the crash
  screen: `Etc/Unknown` (PlayStation, HeadlessChrome), `GMT+04:00` (TV
  browsers), `Europe/Kyiv` on Chrome < 103. It tries the zone, its older name
  (`Europe/Kiev`), an `Etc/GMT` zone for a whole-hour offset, then UTC.
  `viewerTimeZone()` returns a checked zone too.

## 3. API (`/calendar-events`)

| Route | Who | What |
|---|---|---|
| `POST /` | signed in | create (and save) |
| `GET /:id` | anyone | one event with its creator; private ones by link |
| `PATCH /:id`, `DELETE /:id` | owner | `null` clears flag, image, country, end, lineup |
| `POST /:id/save` | signed in | toggle → `{ saved, saves }` |
| `POST /:id/official` | admin | `{ isOfficial, pinByDefault? }` |
| `GET /public` | anyone | Community: `sort=soonest\|saves\|newest`, `show=all\|official\|real\|fictional`, and for admins only `notOfficial\|lostOfficial` and `createdFrom` / `createdTo` (ISO instants, inclusive; 401 without a valid token, so the client refreshes an expired one and retries, 403 for non-admins), `lineup`, `country`, `search`, pages |
| `GET /me` | signed in | Yours: `when=upcoming\|ended` |
| `GET /me/saved` | signed in | upcoming saves |
| `GET /state?ids=` | signed in | `{ savedIds }` |
| `GET /row?official=next\|all\|none&ids=` | anyone | `{ saved, resolved, official, defaultPinned }` |
| `GET /month?from=&to=&ids=` | anyone | `{ events, savedIds, next }`: every official, saved or asked-for event overlapping the range (62 days at most), ended ones too, and the first one after it |
| `GET /matches?name=&startsAt?&countryCode?&exclude?` | signed in | "Already in Community": up to 5 |

Blocked users' events stay out of Community, the official layer and the
matches. Reports take the `event` type; moderation removes an event through
the owner's delete; account deletion removes the user's events, the saves
of them and the user's saves (with the counters).

**Matches** (`rankMatches`): official first, then the score (shared
distinctive name words ×10, same country +5, closeness in days up to +3),
then saves. Before the creator picks a date the search takes every upcoming
public event sharing a word or the country; with a date, three days either
side.

## 4. The row (`CalendarRow`, `useCalendarRow`)

Under the library buttons in `WidgetsSection`. One request
(`useCalendarRowQuery`, `refetchOnMount: 'always'`), ordered by
`buildCalendarRow` (`src/calendar/rowOrder.ts`, tested):

1. live events (started, before `until`; a date-only event is "Today", never
   live),
2. pinned, 3. saved, 4. the official layer (not saved, not pinned, not
   hidden; 5 with "Next 5"), each soonest first.

- **Pins** are `settings.calendarPinned`; `null` means never changed, so the
  admin's `pinByDefault` events lead (the Eurovision final for new fans).
  Pinning saves the event; unsaving a pinned event unpins it.
- **Hidden** official events are `settings.calendarHidden`; the layer's size
  is `settings.calendarOfficialInRow`. "Hide all events" in the same select
  (Calendar → Saved) is `showCalendarRow: false`: the row keeps the Calendar
  tile, the way back. All four sync (`SYNCED_SETTINGS_KEYS`).
- **Signed out**, saves live in `calendar-storage` (`useCalendarStore`) and
  the row resolves them through `ids`.
- **Cards** (`dp-cal-card`): the library buttons' quiet tile, the heart or
  image, the name (two lines), the date line ("Today, 18:00", "13 Feb, no
  time yet": a date-only event drops the weekday) and a count box like the
  board's points box (`cardCountdown`: days, then hours and minutes, then
  minutes, then Live with a dot). Numbers change once a minute (`useNow`).
- **First tile** opens the library where it was left, Month the first time
  (Saved with the events hidden: the way to show them again is there); a quiet dashed **+** at the end opens Community. No card menu:
  a card opens its event.
- Scrolls sideways; phones run it edge to edge, mouse users get ‹ › over a
  fade (`(hover: hover) and (pointer: fine)` only).

## 5. The event (`EventModal`)

The spokesperson window's layout: the flag (or image) full-bleed over a
flat caption bar, then `EventCountdown` (days, hours, minutes, seconds,
each digit rolling up as it changes; off under reduced motion), the facts
(Official / real / fictional, private, "Added by @user" opening the
profile), and Save, Pin, Share, ⋯ (Copy link, Hide or Show for unsaved
official events, Edit and Delete for the owner, Report for others).

- **Lineup** (`EventLineup`, `lineupStages` in `src/calendar/lineupStages.ts`,
  tested): every stage's own entries in running order under the stage's
  name (no heading for a one-stage contest), "+ 6 qualifiers" where earlier
  stages send entries in, names and flags from the snapshot, no "Show
  all". Wide, the column is pinned to the event's height (absolutely
  placed) and the list scrolls inside it, so a long lineup never makes the
  modal taller; on phones the whole view scrolls and Simulate sticks to the
  bottom edge. An event links the whole contest, never one stage.
  **Simulate** loads the contest through the usual `ContestLoadFlow` (one
  tap, or the load dialog when there's a choice).
- **Admins** get a dashed strip: Official, and Pin for everyone once
  official, or the reason it lost the label.
- **Share links:** `?event=<id>`, in `WEB_ONLY_SHARE_PARAM_KEYS`: the website
  and app bundles open them, but they don't open the apps from outside until
  `event` joins the AASA file and AndroidManifest.xml with a store build
  (an AndroidManifest change also changes the Android runtime fingerprint).

## 6. The library (`CalendarModal`)

The Themes and Contests frame (`LibraryModal`), with a tab of its own before
Yours (`firstTabs`):

- **Month** (`MonthPlace`): §6.1.

- **Yours**: upcoming events by month, then Ended (greyed) for copying next
  year. Signed out: the sign-in panel.
- **Saved**: the row explained: "Official events in my row", then Pinned,
  Saved, From official events and Hidden official events, each row's button
  undoing what put it there (unpin, unsave, hide, show).
- **Community**: an agenda by month (`AgendaList`), Sort (Soonest, Most
  saved, Newest; only Soonest groups by month), Show (All, Official only,
  Real shows, Fictional, With a lineup), search. Admins also get Show →
  "Real, not official yet" and "Lost the Official label", and a **Created**
  select (the libraries' `useCreatedFilter`: when the event was added, not
  its own date, in whole local days). To find events worth the label: Real,
  not official yet + Created + Most saved.

### 6.1 Month (`MonthPlace`, `src/calendar/month.ts`, tested)

Official events and the fan's saved ones as a month (spec:
`.scratch/calendar/spec-month.md`). Nothing else: Community has too many
copies of one show. Official events hidden from the row still show, because
hiding is about the row.

- **Data:** `GET /month` for the month in the fan's zone with a day's margin;
  the client sorts events into days (`eventsByDay`). The months next to it
  are prefetched. Saved ones come from `savedIds`, since the row only knows
  upcoming events; signed out, from `localSaves`.
- **Days** (`eventDays`): a timed event is on the fan's day, a date-only one
  on its own zone's. One that lasts 24 hours or more is on each of its days
  (a last night that ends before 6 counts as the day before); a show that
  ends after midnight stays on its evening.
- **Opens** on this month, or the next with events when nothing is left
  (`openingMonth`), then stays where the fan goes.
- **Weeks** start where the device's language says (`firstWeekDay`), not the
  app's: "en" alone would mean Sunday for all of Europe. `en-US` outside
  America counts as Monday.
- **Two layouts by its own width** (`useHasNames`, 720px): names in the days,
  or hearts with the picked day's events listed below. The year is dropped
  from a name when it's the month's (`shortEventName`), and a last number
  stays with its word (`splitLastNumber`).
- An older backend has no `/month`: the tab shows the load error and the
  other tabs work, so the backend deploys first.

## 7. The form (`EventFormModal`)

The card as the row will draw it on top, then: name with "Already in
Community" matches (new events, debounced; "Save this one" saves the match
and opens it), Real show / Fictional, flag (country select) or Upload image
(`/entry-flags`, 500 KB; a real event with an image gets an optional
Country), date, time or "Time not announced yet", time zone (from the
flag's country until picked by hand, `countryTimeZones.ts`; the hint says
the time for the viewer), an optional end, the lineup (one of the
creator's public contests), Public / Private. Not a `<form>` (its buttons would
submit it): Enter in a text, date or time field saves.

- "Add an event" (`openEventFromContest`) in the ⋯ menu of your own
  contests in Contests → Yours (`ContestListItem`) and of your open contest
  in the setup (`ContestCard`) opens the form with the contest's name,
  host and lineup; for a private contest it's greyed out with "Make the
  contest public first".
- Editing an official event warns that date, time, lineup or visibility
  changes remove the label.

## 8. Not yet

Swiping between months and adding an event on a day, your-country-first
ranking (every real event stores `countryCode` for it),
reminders, home-screen widgets, events on profile pages, "compare with your
prediction", and `?event=` universal links (store build).
