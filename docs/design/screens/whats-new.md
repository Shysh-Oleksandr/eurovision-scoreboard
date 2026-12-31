# Design: What's new and Upcoming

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
  (`openAt(category, settingId)`, `.dp-set-row`).
- "New" beside the date, in the accent, for entries since the last visit;
  nothing on a first visit.
