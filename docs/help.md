# Help

Short answers to what fans ask, each with a button that opens the thing, and a search that also finds settings. It replaced the Guide (39 sections, 3,000 words in nine languages) on 2027-01-01, after 31 of its sections turned out wrong: nothing tied its words to the screens they described.

Design rules: `docs/design/screens/help.md`.

## 1. Where it opens

- The setup's header (`HelpButton`), the simulation's ⋯ (`SimHeader`) and a line in Feedback. All call `openHelp()` (`src/state/helpStore.ts`).
- `HelpHost` is in `EventSetupModal` but outside the setup's own modal, like Settings, so it opens over the show too. It loads on the first open and then stays: coming back from what a button opened finds the same answer and search.
- The classic layout has no way in during a show, only the setup's button.

## 2. The answers (`src/components/help/answers.ts`)

An answer is an id, and in `messages/*.json` under `help.answers.<id>`:

- `title`: what the fan wants to do, as they'd say it.
- `text`: one to three sentences. `<b>{name}</b>` is a button or a setting; `<more></more>` and `<gear></gear>` draw the buttons that only have an icon.
- `words`: for the search only. What fans call it, also what it used to be called.

**Names come from the app.** `names` maps each `{name}` to the message key of the real button, so a renamed one is right here at once. Never type a button's name into a text. `help.test.ts` fails in every language when a key is gone, a name has a placeholder, or a setting doesn't exist.

**Settings aren't explained.** Each has a line of its own in Settings, and the search finds it. An answer may send to one (`setting`), when a fan wouldn't know that it's a setting.

What the tests can't see: a thing that moved (the text says "on the contest's card"), or works differently. Whoever changes the feature changes its answer.

## 3. The buttons (`useHelpActions.ts`)

- Help closes first, then the target opens: most windows stay mounted and would come up under it.
- A button that can't work now isn't shown (Stats before a stage is over, Next year without a winner, Set up a stage during a show). The text says where the thing will be.
- Themes, Contests, Graphics, Trivia, the Calendar and everything else inside the setup's modal need it open: `showSetup`. Stats and Share belong to the show, so the setup closes (`showBoard`); they're run through the shortcut registry, which only has them when they're there.
- A new fan's calm setup hides the lineup's tools, so there the button is "Change the lineup".
- **A screen whose state is local** answers a request: `requestFromHelp('addStage')`, and `useHelpRequest('addStage', open)` in the component that owns it. The request waits for the component: the setup's effects don't run while it's closed (`<Activity>`).

## 4. The search (`useHelpSearch.ts`)

- An answer matches when its title, text and words have every word of the query, accents and case aside. When neither an answer nor a setting has them all, the closest answers show.
- Settings come from Settings' own search (`useSettingsSearch`), each word on its own. They're links: `openSetting(id)`, or `openTab` for Odds and Relations. Under a setting with no line of its own stands the setting it belongs to (two are called Speed).

## 5. Adding an answer

1. Ask whether the screen itself could say it. Requests that keep coming back (`.scratch/user-requests/`) are a better reason than a new feature.
2. Add it to `HELP_GROUPS`, its texts to the nine message files, then `yarn gen:messages`.
3. Add its button, and press it from the setup and from a show.
