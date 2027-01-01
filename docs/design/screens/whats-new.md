# Design: What's new, Upcoming and Feedback

DESIGN.md's rules come first. This file only has what's particular to these screens.

## What's new and Upcoming (`feedbackInfo/UpdateList.tsx`, `.dp-up-*`)

**A list to scan, not to read through.** Entries on hairlines, no cards.
From 600px of list (a container query) the date has a column of its own;
narrower, it's a line above. Either way it stays in view with its entry.

- An entry's 4–6 main changes have a name (800, 16.5px) and a sentence or two
  (500, 14.5px, 66ch at most); the rest are single lines under "Also new".
- **Settings are links, never directions in the text**: "Change in Settings"
  under a feature, a quiet "Settings ›" at the end of a line. They open
  Settings with that row centred and ringed in the accent for two seconds
  (`openSetting(id)`, `.dp-set-row`).
- "New" beside the date, in the accent, for entries since the last visit;
  nothing on a first visit.

## Feedback (`feedbackInfo/FeedbackPanel.tsx`)

**A note from a person, then how to write to them.** No cards, no heart, no
request for money (owner, 2026-12-31).

- The developer's note comes first, at 16–17px, in their own words. Don't edit
  or shorten it; a translation changes only with it.
- The email address is on the button itself: it can be read and typed where no
  mail app opens. GitHub comes second, since most fans have no account there.
- One line under them leads to Help: many fans ask for what's already there. Not
  over another window (Graphics), which could cover it.
- Rate DouzePoints only in the apps.
- About, Privacy and Terms are a quiet line of links under a hairline. About
  has the credits that the flags' licences ask for, so its link stays.
- Keep the tabs' names short: the phones' bottom bar cuts long ones (Feedback
  is one word in every language).
