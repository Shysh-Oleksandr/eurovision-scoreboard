import type { UpdateItem } from './types';
import { updateKey } from './updateKey';

import { APP_STORES_LIVE, APP_STORES_RELEASE_DATE } from '@/config/appStores';

const OLD_WHATS_NEW = [
  {
    date: '2026-06-18',
    title: 'Improved the UI for the themes and contests modals',
  },
  {
    date: '2026-06-14',
    title: 'Added Portuguese localization',
  },
  {
    date: '2026-06-05',
    title:
      'Added the ability to have different points system for each stage. Made the final reveal animation less predictable. The "Allow points to the same entry multiple times" option now also works for televote. Small UI improvements',
  },
  {
    date: '2026-06-05',
    title:
      'Added the Pre-1975 points system support. Added the heart flag icons for all world countries. Added a donation option. Bug fixes',
  },
  {
    date: '2026-06-04',
    title:
      'Added the winner reveal animation (ESC 2026 style). Added a guidebook for the app. Small improvements',
  },
  {
    date: '2026-05-25',
    title:
      'Improved the winner modal UI. Corrected the default semi-final voting mode for each ESC edition',
  },
  {
    date: '2026-05-24',
    title: 'The ESC 2026 theme. Small UI improvements',
  },
  {
    date: '2026-05-17',
    title: 'Added the ESC 2026 data',
  },
  {
    date: '2026-05-16',
    title:
      "Added the ability to have different points system for jury and televote. Added the country leaderboard based on user's own completed contests. Added more font options. Added a setting to use the same font regardless of the theme. Added a setting to hide voting hints. Small fixes.",
  },
  {
    date: '2026-05-13',
    title:
      'Added the option to have rounded country design in custom themes (ESC 2026 style)',
  },
  {
    date: '2026-04-18',
    title:
      'Improved the sound effects logic: fixed overlap issue, added an optional delay for each sound. Fixed the issue with disappearing sound and theme background images. Added grouping for themes and contests. Added the interface font selection for custom themes',
  },
  {
    date: '2026-04-14',
    title: 'Added the option to enable minimalistic round and square flags',
  },
  {
    date: '2026-04-11',
    title: 'Sound effects support for custom themes',
  },
  {
    date: '2026-04-09',
    title:
      'Added the split screen qualifier reveal mode (ESC 2025 format). To use it, enable "Pick qualifiers without awarding points" in the settings and then enable "Enable split screen qualifier reveal mode".',
  },
  {
    date: '2026-04-08',
    title: 'Added presets for the predefined voting',
  },
  {
    date: '2026-03-29',
    title:
      'Added the global country leaderboard and per-user country statistics based on the completed contests',
  },
  {
    date: '2026-03-22',
    title:
      'Added the ability to enter the total country points to quickly share the results (requires enabling predefined voting in the settings).',
  },
  {
    date: '2026-03-17',
    title: 'Added the running order setup. Improved the tie-break logic.',
  },
  {
    date: '2026-03-15',
    title:
      'Added the ability to categorize custom entries. Improved round flags and added square flags. Added the new scoreboard and DouzePoints animations (ESC 2025 style). Added a count-up points animation. Small improvements',
  },
  {
    date: '2026-02-22',
    title:
      'Added the ability to select multiple entries in a section and move them in bulk',
  },
  {
    date: '2026-02-21',
    title:
      'Added the ability to follow other users and see the feed with their activities. The ability to share a profile, theme, or contest by link. Small improvements',
  },
  {
    date: '2026-02-15',
    title:
      "Implemented the user profile page, which displays the user's public custom themes, contests, and profile information (click the user's profile picture to access)",
  },
  {
    date: '2026-02-01',
    title:
      'Extended the theme customization: options for jury points panel rounding and removing underline. Added venue and hosts fields for custom contests. Added new rounded flags. Added an option to blur modal background. Small improvements',
  },
  {
    date: '2026-01-25',
    title:
      'Extended the theme customization: different flag and points container shapes. Option to not use uppercase for entry names. Better hover effect',
  },
  {
    date: '2026-01-18',
    title:
      'Extended the theme customization: separate ranking colors for each state, opacity control for background colors, and gradient support for ranking and jury points panel backgrounds',
  },
  {
    date: '2026-01-13',
    title: 'Added ESC 2026 setup',
  },
  {
    date: '2026-01-10',
    title:
      'Added the ability to quick select themes and contests from the dropdowns',
  },
  {
    date: '2026-01-09',
    title:
      'Fixed the issue with the image generation when it includes custom entries',
  },
  {
    date: '2026-01-08',
    title:
      'Added saving and loading a theme with a contest. Added two-column scoreboard layout on mobile. Improved the long entry names display',
  },
  {
    date: '2026-01-06',
    title:
      'Added the ability to load contest parts (general info, setup, simulation) and present the contest simulation with the same results as the original contest.',
  },
  {
    date: '2026-01-03',
    title:
      'Added custom confirmation popups for certain actions. Added loading spinner.',
  },
  {
    date: '2026-01-02',
    title:
      'Added rank-based qualifier targets. Added saving custom entries from other contests (to do this, load the contest → remove custom entries from participants → open the Imported section → click the "Save to your custom entries" button).',
  },
  {
    date: '2026-01-01',
    title:
      'Added reordering all stages during adding/editing a stage. Minor fixes',
  },
  {
    date: '2025-12-31',
    title:
      'Contests - saving the simulation setup and results. Public contests browsing and loading.',
  },
  {
    date: '2025-12-24',
    title: 'Allowed the negative points in the points system',
  },
  {
    date: '2025-12-14',
    title: 'Added winter effects. Added JESC 2025 theme',
  },
  {
    date: '2025-12-13',
    title: 'Added JESC 2025',
  },
  {
    date: '2025-12-09',
    title: 'More fixes with the contest setup',
  },
  {
    date: '2025-12-08',
    title: 'Fixed the issue with the qualifier targets validation',
  },
  {
    date: '2025-12-07',
    title:
      'Flexible contest setup: create unlimited stages with custom qualifier targets (e.g., Heats, Quarter-finals, etc.). Improved voting country selection. Various small enhancements.',
  },
  {
    date: '2025-11-23',
    title: 'Small improvements & bug fixes',
  },
  {
    date: '2025-11-22',
    title: 'Added localization for 8 languages',
  },
  {
    date: '2025-11-15',
    title:
      'Fixed some crashes. Added the ability to reuse existing flags when adding custom entries',
  },
  {
    date: '2025-11-14',
    title: 'Fixed some issues. Added automatic error reporting',
  },
  {
    date: '2025-11-06',
    title:
      'The shade selector for the interface colors. Copying colors from one field to another. Small fixes',
  },
  {
    date: '2025-11-05',
    title:
      'Added the ability to save and like custom themes. Small improvements',
  },
  {
    date: '2025-11-02',
    title:
      'Custom theme builder. The ability to use public themes. Small improvements',
  },
  {
    date: '2025-10-11',
    title:
      'Saving custom entries in user profile (with migration from locally stored entries). Persisting the setup and scoreboard progress.',
  },
  {
    date: '2025-10-10',
    title: 'Fixed authentication issues on iOS',
  },
  {
    date: '2025-10-06',
    title: 'Added user authentication, profile creation and editing',
  },
  {
    date: '2025-09-28',
    title: 'Bug fixes & small improvements',
  },
  {
    date: '2025-09-21',
    title: 'The ability to predefine voting (enable in settings)',
  },
  {
    date: '2025-09-13',
    title: 'Presentation mode',
  },
  {
    date: '2025-09-13',
    title: 'Performance improvements',
  },
  {
    date: '2025-09-07',
    title:
      'Added the ability to share simulation results during voting. Small layout improvements',
  },
  {
    date: '2025-09-06',
    title: 'Share stats improvements',
  },
  {
    date: '2025-08-31',
    title:
      'Added split stats and summary stats. Added the ability to generate the stats image',
  },
  {
    date: '2025-08-27',
    title:
      'The 2016-18 televote reveal order (from lowest points to highest). Small improvements',
  },
  {
    date: '2025-08-26',
    title: 'Fixed the board reordering issue on desktop',
  },
  {
    date: '2025-08-25',
    title:
      'Added the ability to pick qualifiers for semi-finals by selection (without awarding points)',
  },
  {
    date: '2025-08-23',
    title:
      'Added the ability to generate, customize, and download a screenshot of the final scoreboard results for sharing',
  },
  {
    date: '2025-08-16',
    title: 'Added the ability to save and load custom presets',
  },
  {
    date: '2025-08-14',
    title: 'Added the ability to use custom background images',
  },
  {
    date: '2025-08-13',
    title: 'Added the 2016-2022 JESC presets and 2021-2022 themes',
  },
  {
    date: '2025-08-12',
    title:
      'Added the Junior Eurovision support with custom themes for 2023 and 2024',
  },
  {
    date: '2025-08-10',
    title:
      'Added the heart flag icons for all Eurovision countries, the search for hosting countries, the televote progress bar, and settings for limiting manual televote points',
  },
  {
    date: '2025-08-09',
    title: 'Added the settings for the contest name, year, and host country',
  },
  {
    date: '2025-08-08',
    title:
      'Added the ability to sync voters with participants (enabled by default)',
  },
  {
    date: '2025-08-03',
    title:
      'Added voting countries selection, reordering, correct initial order for all years, Rest of the World voting, and auto-qualifier voting in semi-finals',
  },
  {
    date: '2025-08-01',
    title: 'Small bug fixes',
  },
  {
    date: '2025-07-29',
    title:
      'Added the ability to assign the DouzePoints animation for specific points. Small bug fixes',
  },
  {
    date: '2025-07-27',
    title: 'Added the points system configuration. Small UI improvements/fixes',
  },
  {
    date: '2025-07-20',
    title:
      'Added the Undo button, full screen mode option, and confirmation before leaving the page during simulation. Allowed to view the scoreboard for semi-finals after the final results. Small UI improvements',
  },
  {
    date: '2025-07-19',
    title:
      'Added UI Preferences settings. Added the ability to always display the rankings. Small improvements',
  },
  {
    date: '2025-07-17',
    title: 'Small bug fixes',
  },
  {
    date: '2025-07-14',
    title:
      'Remade the random voting logic. Added configurable odds with presets for each year based on the actual results. Added detailed voting breakdown for each stage and voting mode',
  },
  {
    date: '2025-07-11',
    title: 'Improved the animation performance',
  },
  {
    date: '2025-07-08',
    title:
      'Added the Grand Final editing. Increased the custom entries storage capacity',
  },
  {
    date: '2025-07-07',
    title:
      'Added semi-finals creation and editing. Allowed to select voting mode for each stage',
  },
  {
    date: '2025-07-03',
    title: 'Added 2016 theme. Improved assets loading for better performance',
  },
  {
    date: '2025-07-02',
    title:
      'Migrated from Vercel to Cloudflare. Set up the new domain - douzepoints.app. Added 2017 theme',
  },
  {
    date: '2025-06-30',
    title: 'Added 2019 and 2018 themes. Added confetti for the winner 🎉',
  },
  {
    date: '2025-06-29',
    title: 'Added custom entry creation and bulk assignment',
  },
  {
    date: '2025-06-28',
    title:
      'Decoupled the theme from the year. Added all countries in the world for selection',
  },
  {
    date: '2025-06-27',
    title: 'Added 2021 theme and 2020 countries',
  },
  {
    date: '2025-06-26',
    title:
      'Improved the feedback and updates modal. Added 2022 theme. Fixed the layout issue on iPad',
  },
  {
    date: '2025-06-25',
    title: 'Improved the board reordering animation. Fixed UI bugs',
  },
  {
    date: '2025-06-24',
    title:
      'Added the ability to see the final results of all participating countries. Improved semi-finals functionality',
  },
  {
    date: '2025-06-24',
    title: 'Added the semi-finals and custom countries selection',
  },
];

const WEBSITE_UPDATES: UpdateItem[] = [
  {
    date: '2027-01-02',
    features: [
      {
        title: 'Televote country by country',
        text: 'Every country can now give its televote 1 to 12, like a jury, with the same intros and animations. Choose it for every show, or for one stage in its setup.',
        setting: 'televoteGiving',
      },
      {
        title: 'The last two, side by side',
        text: 'A new final reveal puts the last two countries next to each other on a split screen. The last points count up (JESC 2026 style) or come all at once (older ESC edition styles).',
        setting: 'enableFinalReveal',
      },
      {
        title: 'Animated televote points',
        text: 'When a country gets its televote points, its row now plays the theme’s 12 points animation, like in the jury vote.',
        setting: 'animateTelevotePoints',
      },
      {
        title: 'Simpler settings',
        text: 'They follow the order of a show, with pictures to choose from and every explanation in sight. A contest’s name, year and host are now in its card’s ⋯ menu, under "Edit details".',
      },
      {
        title: 'Friends and rivals',
        text: 'Open Relations in Settings and pick a country to see who it votes for and who votes for it. Change any of it and see what that does to the points.',
      },
      {
        title: 'Help instead of the Guide',
        text: 'Short answers to what fans ask most, with buttons that take you there. The search finds settings too. Open it from the setup or the show’s ⋯ menu.',
      },
    ],
    also: [
      {
        text: 'When you set the votes yourself, totals update as you type, and both Rank and Totals follow friends and rivals',
        setting: 'enablePredefinedVotes',
      },
      {
        text: 'Stats images are easier to read on a phone, and you can share the 12 points and Votes tabs too',
      },
      {
        text: 'Open "Results and records" on a fan’s profile to see their public contests, countries and records',
      },
      {
        text: 'The Calendar has a Month tab with official events and the ones you saved',
      },
      {
        text: 'The Country leaderboard has a search, and tapping a country opens its page in History',
      },
      {
        text: 'The final reveal’s Bar style is redrawn in the scoreboard’s colours',
        setting: 'enableFinalReveal',
      },
      {
        text: 'Restart and Start ask first when a show is in progress, so you don’t lose its votes by accident',
      },
      {
        text: 'On phones, two-column scoreboards with small flags have higher rows',
      },
      { text: 'Bug fixes & small improvements' },
    ],
  },
  {
    date: '2026-12-31',
    features: [
      {
        title: 'A new theme editor',
        text: 'Making a theme now means looking at it: a piece of the real scoreboard stays beside the options, takes points and shows every change. Open Themes and press New theme.',
      },
      {
        title: 'Tap a colour to change it',
        text: 'Tap any part of the scoreboard to pick its colour, or change a colour everywhere it’s used at once. Gradients and transparency are in the same new picker.',
      },
      {
        title: 'See all 12 points animations',
        text: 'Each animation is a picture on your own country’s row. Tap one to play it, then change its colours, speed and parts.',
      },
      {
        title: 'Rows without gaps',
        text: 'Themes can have a scoreboard whose rows touch, as in the 2011–2014 shows. In the theme editor, open Rows and choose "Straight, no gaps".',
      },
      {
        title: 'Undo, and drafts',
        text: 'Every change to a theme can be undone. Close the editor halfway and your draft waits on your device for 30 days, pictures included.',
      },
      {
        title: 'Twelve ready-made designs',
        text: 'Open Graphics and press one: a winner, a song card, your top 10, who’s in and who’s out. It fills itself in from your contest. Pick a country, add a photo, save.',
      },
      {
        title: 'Put your country in a design',
        text: 'In Graphics, open a design and pick a country: its flag, name, artist and song change together. It works in older designs too, and long names now fit.',
      },
      {
        title: 'A picture for every country',
        text: 'Under Country, press "Make all 26" and get one for everyone in your final. Add their photos all at once, then save them together.',
      },
      {
        title: 'Find designs by type',
        text: 'Community in Graphics has winner cards, results, postcards and more to choose from, and a row of our favourites on top.',
      },
    ],
    also: [
      {
        text: 'Before a semi-final’s first point, press "Just pick the 10 qualifiers" to choose who goes through without giving points',
        setting: 'isPickQualifiersMode',
      },
      {
        text: 'Row, flag and points box shapes are pictures you tap, drawn with your theme’s own row',
      },
      {
        text: 'Theme cards show three rows of the scoreboard. Tap one to watch your country take the 12',
      },
      { text: 'Hear a theme’s sounds with the points while you choose them' },
      {
        text: 'Photos in designs can be moved, zoomed and made black and white',
      },
      {
        text: 'Before you publish a design, see it with another country and check what others can change',
      },
      {
        text: 'Pictures from Graphics no longer come out blank or cut off',
      },
      {
        text: 'If a picture or a sound doesn’t upload, the theme is still saved and you can try again',
      },
      { text: 'Bug fixes & small improvements' },
    ],
  },
  {
    date: '2026-12-30',
    features: [
      {
        title: 'Every Eurovision since 1956',
        text: 'Start any of them, or any Junior Eurovision since 2003, with the real songs, running order and voters. The points are as they were too, like the ten single points of 1957.',
      },
      {
        title: 'Straight to the show',
        text: 'Start and Continue now open the scoreboard right away. A year you haven’t changed runs like the real show. To set up a stage first, press the arrow on the button.',
        setting: 'showStageSetup',
      },
      {
        title: 'Your contests in History',
        text: 'Every contest you finish and save gets its own page, and so do your countries and records. Open History, then Yours. It replaces "My entry leaderboard".',
      },
      {
        title: 'A sound library for your themes',
        text: 'In the theme editor’s Sound tab, take a ready set for the whole show or choose a sound for each moment. The flag parade and the vote intro can have one too.',
      },
      {
        title: 'Sound in official themes',
        text: 'Most of them now have sounds, taken from fans’ themes. They start silent: turn them on with the sound button next to Setup. You can suggest better ones there.',
        setting: 'officialThemeSound',
      },
      {
        title: 'Each edition’s own logo',
        text: 'Eurovision and Junior contests now show their year’s logo in place of the host’s heart, on the scoreboard and when you pick a year.',
        setting: 'showEditionLogos',
      },
    ],
    also: [
      {
        text: 'Near the end of a final’s televote, see who can still win and how many points each one needs',
        setting: 'showContenders',
      },
      {
        text: 'The theme editor’s new Fonts tab shows each font on the scoreboard as you tap it, and searches all fonts at once',
      },
      {
        text: 'The theme editor tells you which letters a font lacks, like Š or the Ukrainian ones',
      },
      {
        text: 'A small DouzePoints logo in the scoreboard’s corner, for streams and shared screens',
        setting: 'showBrandMark',
      },
      {
        text: 'Show the results so far at any time in the jury vote, from the ⋯ menu or with the L key',
        setting: 'resultsSoFar',
      },
      {
        text: 'Turn the sound on or off with the A key',
      },
      {
        text: 'A contest can have a banner on its card again, besides its logo',
      },
      {
        text: 'The allocation draw has a new look',
      },
      {
        text: 'New songs in "Next year" follow each country’s form around that year',
      },
      { text: 'Bug fixes & small improvements' },
    ],
  },
  {
    date: '2026-12-28',
    features: [
      {
        title: 'Flag parade',
        text: 'A final’s presentation now opens with every entry on its own card, with its number, artist and song in its flag’s colours. Tap for the next one. Voting by hand? Play it from the ⋯ menu.',
        setting: 'flagParade',
      },
      {
        title: 'An intro before each vote',
        text: 'In presentations, the name of whoever votes next takes the scoreboard’s place for a moment, in their flag’s colours. Pick bands, like in 2023, or a heart, like in 2026.',
        setting: 'voteIntro',
      },
      {
        title: 'Lower points in a list first',
        text: 'A country’s lower points show in a list of their own, like at Eurovision. Then they land on the scoreboard and the 12 follows. Tap the list to skip ahead.',
        setting: 'juryPointsReveal',
      },
      {
        title: 'Results so far',
        text: 'The top 5 shows now and then during the jury vote. After the last jury, the full result stays until you continue to the televote.',
        setting: 'resultsSoFar',
      },
      {
        title: 'A new winner popup',
        text: 'The winner’s flag is raised on a pole and waves over the scoreboard. If you prefer, the winner’s row can rise from the scoreboard instead.',
        setting: 'winnerPopupStyle',
      },
      {
        title: 'Your contest’s own logo',
        text: 'It takes the place of the host’s heart on the scoreboard. Tap the heart on the contest card in the setup to add one.',
      },
    ],
    also: [
      {
        text: 'A "New leader" popup when a country takes the lead in the jury vote',
        setting: 'votePopups',
      },
      {
        text: 'After a semi-final, the qualifiers take the scoreboard’s place, in the order they sang',
        setting: 'showQualificationModal',
      },
      {
        text: 'National finals show each artist and song instead of the same flag on every row',
      },
      {
        text: 'The JESC 2024 jury reveal has a new design, and you can give the points yourself',
        setting: 'enableJuryScaleReveal',
      },
      {
        text: 'Share images can show where each country goes next in place of its points',
      },
      { text: 'Bug fixes & small improvements' },
    ],
  },
  {
    date: '2026-12-25',
    features: [
      {
        title: 'Seasons',
        text: 'Play a year’s national finals and its main contest together, in any order. Each winner becomes its country’s entry. Choose "Make it a season" in the contest card’s ⋯ menu.',
      },
      {
        title: 'History',
        text: 'Every Eurovision since 1956 and Junior Eurovision since 2003: results, voting grids, records and a page for every country. Find it in the setup.',
      },
      {
        title: 'Your 2026 in DouzePoints',
        text: 'Your champion, your closest finish and a label that fits, told like a jury spokesperson. Sign in and open it from the setup or your profile until 31 January.',
      },
      {
        title: 'Real national finals',
        text: 'The contest picker has a National finals tab, with the real lineups of 2025 and 2026. If one is missing, build it and choose "Suggest as the real lineup" in the contest card’s ⋯ menu.',
      },
      {
        title: 'Two more ways to play Trivia',
        text: 'The Quiz asks ten questions, from 1 point to douze points. The Road has every finalist since 1975 to guess, from the easiest to the hardest.',
      },
      {
        title: 'Quick result',
        text: 'Get the result of a stage, or of the whole contest, without watching the vote. Find it in the stage setup. Changed your mind? Choose "Watch it anyway".',
      },
    ],
    also: [
      {
        text: 'A Voting data tab in the stats: how each juror ranked every song, and each country’s full televote ranking',
      },
      {
        text: 'Withdraw or disqualify an entry between stages, from the simulation’s ⋯ menu',
      },
      { text: 'Next year can bring withdrawals, returns and debuts' },
      {
        text: 'Seasons can be public, and you can start your own from another fan’s',
      },
      {
        text: 'National finals can have jurors that aren’t countries, each with a name and picture',
      },
      {
        text: 'Combined voting follows the real rules: "Points added" (2009–2012) or "Ranks added" (2013–2015), in the stage editor',
      },
      { text: 'Choose "Pick the qualifiers" for a single stage, in its setup' },
      {
        text: 'Custom themes can use the ESC 2013 douze points animation (ice shatter)',
      },
      {
        text: 'In the ESC 2016 animation, a row that climbs leaves in a flash and comes back at its new place',
      },
      {
        text: 'Custom themes can have a different background image on phones, and their own colours for the leader’s place and the voting country',
      },
      {
        text: 'Made-up songs are more varied, with titles in many more languages',
      },
      {
        text: 'Designs in Graphics have their own page: give them 12 points, save them and see more by the same fan',
      },
      {
        text: 'Turn your phone sideways to see the whole scoreboard next to the voting',
      },
      { text: 'Bug fixes & small improvements' },
      { text: 'Merry Christmas and a happy New Year! 🎄' },
    ],
  },
  {
    date: '2026-12-20',
    title:
      '<list><item>Added Guess the entry, a daily Eurovision puzzle with three levels: Easy (a top 10 since 2010), Medium (any finalist since 2000) and Hard (1975 to 1999). Find each entry in six guesses: clues open one at a time, from the era and region to the year, the song title and the country, and each guess shows how close its country, year and place were. Find it in the setup, next to the Calendar</item><item>"Years" turns every final since 1975 into a scoreboard to complete: the places and points are there, and you find the countries row by row, with clues and points like the daily</item></list>',
  },
  {
    date: '2026-11-30',
    title:
      '<list><item>Replay the real show: watch any Eurovision since 2004 again with its real running orders and votes. Choose "Replay the real show" in the contest card’s ⋯ menu</item><item>What if…: replay a real final with some votes left out. Count only the juries or only the televote (from 2016), leave out the Rest of the World or any countries you choose. Find it in the contest card’s ⋯ menu and in the results</item><item>Added the real artists and songs of every edition. They show on the winner’s screen, in the running order, in the stats’ Votes tab and, if you turn on "Songs", in share images and Graphics scoreboards. Search the lineup by artist or song too</item><item>Give entries their own artists and songs for your contest, or make them up in one tap. Choose "Artists and songs" in the contest card’s ⋯ menu, "Artist and song" in a country’s menu, or "Songs" in the running order</item><item>With New songs, Next year gives every country a made-up artist and song</item></list>',
  },
  {
    date: '2026-11-29',
    title:
      '<list><item>Added four more douze points animations: ESC 2016 (sparkle sweep), ESC 2017 (colour fill), ESC 2018 (glitter fill) and ESC 2019 (glow sweep), each in its year’s theme. In these themes the last points show over the flag, like in the broadcast. Custom themes can use both, in the theme editor’s Visuals tab</item><item>Added the Calendar: count down to national finals, song reveals and fan contests. Save events from Community or make your own, and simulate an event’s lineup in one tap. Your saved and official events show in the setup, under Themes, Contests and Graphics</item><item>Winter effects are back: snow falls over the app and settles on panels and buttons, from 1 December until spring. Turn them on or off, or choose only the falling snow, in Settings → Effects & motion</item><item>Added a Top points tab to the stats: who got the 12 points from the juries and from the televote. Switch to "All scores" to see how many of each score every entry got</item><item>Ties are now broken the official way: after the televote, the entry with points from more countries goes first, then the one with more 12s, 10s and so on</item><item>Load a contest in one tap. If it has votes, choose to show the results, watch the vote again or start a new vote. To take only some parts, choose "Copy parts into my contest" in its menu</item><item>Mark your contest as a real show or fictional, and filter Community contests by it</item><item>Give each scoreboard in a design its own countries (e.g., four quarter-finals in one image): select it and choose "Own rows" under Data. Graphics now has Yours, Saved and Community, like the libraries</item><item>In the lowest-to-highest televote reveal, the voter’s window shows the flags still waiting for their points. A jury that gives the 12 stays on screen until the animation ends</item><item>In the ESC Asia winner reveal, a country that can’t win shows the points it got from the audience</item><item>Round and square flags are drawn square, so emblems like Malta’s cross are no longer cut in half</item><item>Bug fixes & small improvements</item></list>',
  },
  {
    date: '2026-11-24',
    title:
      '<list><item>Added a Votes tab to the stats: pick a country and see its points as a ring of flags, received or given</item><item>Redesigned the contest and theme pickers in the setup: Latest, a tab for each series and a year grid, plus search and Quick select. Default themes show a preview of their background</item></list>',
  },
  {
    date: '2026-11-23',
    title:
      '<list><item>Share the semi-final allocation draw as an image</item><item>Added a Participating countries design to Graphics: every country in the contest, A–Z, with heart flags, as a portrait card</item><item>A contest’s hosting country can now be one of your custom entries, with its own name and flag</item></list>',
  },
  {
    date: '2026-11-22',
    title:
      '<list><item>Added three more douze points animations: ESC 2021 (pop-out row), ESC 2023 (circles and words) and ESC 2024 (colour wipe), each in its year’s theme. Custom themes can use them too</item><item>Give a country its own name and flag in a contest (e.g., F.Y.R. Macedonia, or a purple globe for the Rest of the World): open the country’s menu in the setup and choose "Edit name and flag". Pick another flag or upload your own. The country keeps its stats</item><item>Older editions use the names countries competed under back then (F.Y.R. Macedonia, Czech Republic, Turkey). Turn it off with Historical names in Settings → Contest</item><item>Keep your names and flags for every new contest with "Use in my new contests", and manage them in Settings → Contest</item></list>',
  },
  {
    date: '2026-11-21',
    title:
      '<list><item>Added the Next year button: when a contest is over, start the next edition from it.</item><item>Custom entries can have their own colours (up to three), used by the douze points animation and the winner’s confetti</item><item>Redesigned the predefined voting table: pick the points from the bar under the table, tap a voter’s flag to give its whole vote at once, and use "Fill the rest" to randomize only the missing votes</item><item>When a semi-final sends entries to more than one stage (e.g., places 1–10 to the final and 11–16 to a wildcard round), the qualifiers you pick fill those stages in order, and the list shows who goes where. The qualifiers’ flags now fill their space without gaps</item><item>Redesigned the Themes and Contests libraries: Yours, Saved and Community, simpler filters and cleaner cards</item><item>Redesigned the profiles, yours and other fans’</item><item>Redesigned the stage setup that opens before each stage: the running order as scoreboard rows, an Add voters list next to the voters, and Undo for bulk changes</item><item>Redesigned the stage editor: choose "How many" or "Which places" go through, with a one-line summary that points out gaps and overlaps as you type</item><item>Redesigned the Odds settings: a table with the controls beside it, the ranking shown as scoreboard rows with the real odds, a "Set all odds" menu and Undo</item><item>Redesigned the notifications: they show at the top, and there are fewer of them</item><item>Fixed the douze points animation covering the total on some custom themes</item></list>',
  },
  {
    date: '2026-11-20',
    title:
      '<list><item>Added the ESC 2026 douze points animation (gold sweep) to the 2026 theme. Custom themes can use it too</item><item>Customize the douze points animation in your custom themes: colours (flag, theme or your own), speed, which parts play and how strong the glow is. Find it in the theme editor’s Visuals tab, under Customize animation</item></list>',
  },
  {
    date: '2026-11-19',
    title:
      '<list><item>Added the ESC 2022 douze points animation (sound waves) to the 2022 theme. Custom themes can use it too</item><item>Redesigned the stats: they open on a summary, and in the breakdown you can tap a cell to see who gave the points</item><item>Redesigned image sharing: the picture is ready as soon as you open it, with fewer, simpler options</item><item>Save the contest you have open in one tap, from the contest card or the simulation menu. Save a copy and Edit details are in the contest menu</item><item>Winner confetti settings: amount, duration, fall speed and colours (rainbow, theme or the winner’s flag), with a preview. Find them in Settings → Effects & motion</item><item>Redesigned the profile editing. Sign-in methods, blocked users, logging out and deleting your account moved to the new Account screen</item><item>Choose a short code for custom entries, shown where the name doesn’t fit</item><item>Added the "With video" filter to public themes</item><item>Added a Display size setting to the iPhone and iPad app</item><item>Bug fixes & small improvements</item></list>',
  },
  {
    date: '2026-11-18',
    title:
      '<list><item>Added Eurovision Asia 2026 theme and winner reveal</item><item>Added an option to use a video background for a theme</item></list>',
  },
  {
    date: '2026-11-17',
    title:
      '<list><item>Added keyboard shortcuts on desktop</item><item>Added an option to use the old simulation design</item><item>Added an option to always display full country names in the scoreboard</item><item>Bug fixes</item></list>',
  },
  {
    date: '2026-11-14',
    title:
      '<list><item>Redesigned the simulation UI</item><item>Added the Eurovision Asia 2026 data</item><item>Offline support for the mobile app</item><item>More contest entry stats</item><item>Bug fixes & small improvements</item></list>',
  },
  {
    date: '2026-11-01',
    title: 'Redesigned the setup menu',
  },
  {
    date: '2026-10-28',
    title: 'Added the ESC 2027 lineup',
  },
  {
    date: '2026-10-25',
    title:
      'Added the 2026 heart flags with a white outline for all countries. Turn them on in Settings → Look & feel, or per flag in Graphics',
  },
  {
    date: '2026-10-25',
    title: 'Added JESC 2026 data and theme',
  },
  {
    date: '2026-10-08',
    title:
      'Graphics (beta): make your own designs (e.g., contest posters, results, artwork) from starters, community designs or a blank canvas, then export or publish them',
  },

  {
    date: '2026-10-04',
    title: 'Allocation draw',
  },
  {
    date: '2026-10-03',
    title:
      '<list><item>Redesigned the setup modal. Added a custom accent color for each theme</item><item>Added the option to assign participants via drag-and-drop</item><item>Added JESC 2026 and the Eurovision Asia 2026 lineups</item><item>Moved Canada to the All-Time Participants category</item></list>',
  },
  {
    date: '2026-09-06',
    title:
      '<list><item>Jury and televote can have different voters: press "Voter channels" in the Voters tab of a "Jury and Televote" stage and toggle J / T per country</item><item>Rest of the World can now vote in the jury too (switch its J toggle on)</item></list>',
  },
  {
    date: '2026-09-06',
    title:
      'Custom fonts. Option for separate fonts for the scoreboard and the interface',
  },
  {
    date: '2026-08-30',
    title: 'Performance optimizations',
  },
  {
    date: '2026-08-09',
    title:
      'Added the JESC 2024 jury reveal format. Enable "Scale countdown jury reveal" in the voting settings: the jury vote is then shown on a bar chart that first counts down the whole scale (every 1 point from every jury at once, then every 2, and so on), and only then brings on the spokespersons to announce their 12 points.',
  },
  {
    date: '2026-08-08',
    title:
      '<list><item>Predefine voting by only entering the total points</item><item>Redesigned the voting predefinition modal</item><item>Ability to upload a contest banner image</item><item>View contest leaderboard stats of other users</item><item>Small improvements</item></list>',
  },
  {
    date: '2026-07-15',
    title:
      'Added the Excel file import/export functionality for the predefined voting',
  },
  {
    date: '2026-07-12',
    title:
      '<list><item>Rank-based predefined voting generator</item><item>Fixed the drag-and-drop sorting issues when scrolling</item></list>',
  },
  {
    date: '2026-07-11',
    title:
      '<list><item>Creating custom diaspora blocs</item><item>Persisting the diaspora settings in the user profile</item><item>Overriding odds per stage</item><item>Auto-syncing the settings in the user profile</item><item>The by-country view of the relations</item><item>Filtering your own leaderboard by contest groups</item><item>Small improvements and bug fixes</item></list>',
  },
  {
    date: '2026-07-05',
    title:
      '<list><item>Rebuilt the simulation randomization engine with a new probability model calibrated against 20+ years of real Eurovision results, so simulated scoreboards mirror the real shape of a contest</item><item>Rebuilt the Randomness and Points Spread controls so each does one clear job (how unpredictable vs. how spread-out the results are)</item><item>Implemented the Diaspora & Affinity system that adds directed country-to-country voting bias — neighbours, diaspora, and rivalries — with presets generated from two decades of real voting data</item><item>Fixed the issue with displaying incorrect results when loading a saved contest using the presentation mode</item></list>',
  },
  {
    date: '2026-06-20',
    title:
      '<list><item>Added the rank-based odds system</item><item>Added the points spread slider (controls the gap between winners and losers)</item><item>Redesigned the theme creation UI</item><item>Small UI improvements</item></list>',
  },
  ...OLD_WHATS_NEW,
];

/**
 * The store release, dated by `NEXT_PUBLIC_APP_STORES_LIVE` and slotted in by
 * date, so the feedback button's dot appears on release day. Website only:
 * the apps don't announce themselves.
 */
const APP_RELEASE_UPDATE: UpdateItem | null =
  APP_STORES_LIVE && APP_STORES_RELEASE_DATE
    ? {
        date: APP_STORES_RELEASE_DATE,
        id: `${APP_STORES_RELEASE_DATE}-apps`,
        title:
          'DouzePoints is now an app for iPhone, iPad and Android: find it on the App Store and Google Play, or at douzepoints.app/get-app. Store links are also in Settings → Look & feel',
      }
    : null;

/** Newest first: `item` goes before the first update that isn't newer. */
export function insertByDate(
  updates: UpdateItem[],
  item: UpdateItem | null,
): UpdateItem[] {
  if (!item?.date) return updates;

  const index = updates.findIndex(
    (update) => !update.date || update.date <= item.date!,
  );

  return index === -1
    ? [...updates, item]
    : [...updates.slice(0, index), item, ...updates.slice(index)];
}

export const WHATS_NEW = insertByDate(WEBSITE_UPDATES, APP_RELEASE_UPDATE);

/**
 * Names the newest update: the feedback button's dot (`lastSeenUpdate`) and
 * the apps' What's new toast compare against it (`isUpdateSeen`).
 */
export const LATEST_UPDATE_KEY: string | null = WHATS_NEW[0]
  ? updateKey(WHATS_NEW[0])
  : null;

export const UPCOMING_FEATURES: UpdateItem[] = [
  {
    approximateDates: { start: '2026-12-30', end: '2026-12-31' },
    title: 'Small improvements and bug fixes',
  },
];
