# Design: Profile

DESIGN.md's rules come first. This file only has what's particular to these screens.

## Profile modals (`ProfileModal`, `UserProfileModal`, `.dp-profile-*`)

**Who it is stays beside what they made.** From 1024px the person sits in
a 290px column left of the list (the spokesperson column's idea): flat
`--p-950`, hairline, 16px radius, sticky while the list scrolls; the modal
widens to 1040px. Below that the same block is a band above the list that
scrolls away. The frame is the libraries': a header with "Profile", your
own profile's two views beside it, and × to close; no Close bar. On phones
the views move to a bar at the bottom.

- **Identity:** avatar (88px in the column, 64px in the band; the theme's
  placeholder without a picture), the name (22px / 19px, 800) with the
  heart flag, @username, the joined date, then one hairline-framed line of
  plain stats: "128 followers ›" (opens the list) and "12 public items".
  No big-number stat blocks.
- **Actions** (`ProfileActions`): a stack of 46px buttons in the column; on
  phones one row, the first stretching and the others dropping their
  labels when they don't fit (`dp-act-label`). Another fan: Follow is the
  one accent fill (a surface "Following" once followed; signed out it opens
  the sign-in dialog), then Share profile and
  Results and records (their public contests in History, over this window:
  Back returns here; `docs/history.md` §14); report and block sit in the ⋯ in the corner. Your own:
  Edit profile, Account, Share profile, all surface buttons, left-aligned
  in the column.
- **Your profile / Following feed** are tabs in the segmented well, like
  the libraries' places: in the header from `2cols`, in the bottom bar on
  phones (44px segments that share its width). Both views stay mounted.
- **The list's toolbar** (`ContentListToolbar`): All / Themes / Contests /
  Designs as a segmented well (`ContentTypeBadges`: icons, then labels
  only, then two rows) beside the search while both fit, else above it;
  under them Sort by and Created as caption selects (`WidgetSortBadges`,
  `CaptionSelect`: the name in small type over the value, a menu with the
  choice checked) and "Found 12 items" at the row's end, or under the
  selects when it doesn't fit. Never rows of filter chips.
- Theme, contest and design cards are the libraries' own; neighbouring
  designs share one gallery grid, so they sit two to a row. Previous /
  Next (`WidgetPager`) are quiet buttons with chevrons, sentence case.

## Signing in (`SignInDialog`, `SignInButtons`)

- **A small dialog, not the Profile window.** Its title is the reason ("Sign
  in to save your contest"), or just "Sign in". Under it two sentences: what
  an account keeps, then that playing works without one. No list of benefits.
- **One dialog for all of it:** email's address and code are steps of it, with
  Back. The snap between steps isn't animated.
- **The three buttons are one width**, 46px, their marks in one column on the
  left, the labels centred. Apple's is white (its own rule), so it's never the
  smaller one; none is the accent. The Terms line follows, 12px.
- **Nothing is greyed out because you're signed out.** Follow, Like and Save
  look as they do signed in and open the dialog.
- The buttons stand on the screen itself only where the whole place is about
  an account (a library's Yours, fonts, History's Yours); a list inside a
  screen (the lineup's custom entries) has one Sign in button.

## Lists of people (`PeopleDialog`)

- With a search the list keeps one height (640px, or what the screen leaves),
  so the field stays put while the results change. Up to 8 followers there's
  no search and the box is as tall as the list.
- The title counts everyone, not what the search found.
