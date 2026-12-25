import type { RootStackParamList } from '../types/navigation';

/** A bullet that can open the screen it changed (so it is quick to test) and/or be tagged web-only. */
export interface PatchNotesLinkedItem {
  text: string;
  /** Stack screen to open from the bullet's "Open" button. Omit for a web-only note without a link. */
  screen?: keyof RootStackParamList;
  /** Web-only note: shown with a blue "Web" badge, and hidden on mobile. Do not write "On web" in the text. */
  web?: boolean;
  /** Route params, e.g. { behaviorId } for BehaviorLog. Omit for screens without params. */
  params?: object;
  /**
   * Words that already appear in `text` (exact, first occurrence) to underline and link, e.g. "Needs settings".
   * Prefer this: the sentence stays natural and no extra word is added.
   */
  linkPhrase?: string;
  /** Fallback when no phrase in the sentence fits: this label (default "Open") is added underlined at the end. */
  linkLabel?: string;
}

/** A plain string, or an object when the bullet should link to a screen. */
export type PatchNotesItem = string | PatchNotesLinkedItem;

export interface PatchNotesDay {
  /** Local calendar date, yyyy-MM-dd. */
  date: string;
  /** Plain-language, user-facing changes made that day. */
  items: PatchNotesItem[];
}

/**
 * Patch notes shown at the bottom of Settings. Newest day first.
 * Add an entry (or a bullet to today's day) with every user-facing change.
 * Write for the app's user, not for developers. Each note must be 1-2 short lines, no implementation detail.
 * For a change that only exists on web, use { text, web: true } (no "On web" in the text); mobile hides it.
 * When a bullet changed a screen that can be opened directly, use { text, screen, params?, linkLabel? } so
 * the bullet gets an Open button that jumps there for testing. Plain strings still work.
 */
export const PATCH_NOTES: PatchNotesDay[] = [
  {
    date: '2026-12-25',
    items: [
      {
        text: 'New: the Fridge shows how many days of food you have at home. Open it from the Hunger screen.',
        screen: 'Fridge',
        linkPhrase: 'Fridge',
      },
      {
        text: 'New: quick meals made of your foods. Logging one takes its ingredients out of the fridge.',
        screen: 'MealForm',
        linkPhrase: 'quick meals',
      },
      { text: 'Ingredient names show again on the Cook a meal screen.', web: true },
      {
        text: 'New Dashboard: put the widgets you want on it, then move and resize them. Make as many as you like.',
        screen: 'Dashboard',
        linkPhrase: 'Dashboard',
      },
      {
        text: 'New Inventory: your supplies go down by themselves when you log, and show how many days are left.',
        screen: 'Inventory',
        linkPhrase: 'Inventory',
      },
      'When a supply runs low, a Buy task is added to Shopping. Ticking it lets you restock right away.',
      'XP decay can now speed up after the first missed period, e.g. after 3 days, then every day.',
      {
        text: 'The Stats tab is tidier on wide windows: date and range sit in the header, Body and Journal share a row.',
        screen: 'Day',
        linkPhrase: 'Stats tab',
        web: true,
      },
      { text: 'The date and time row of a log no longer stretches across wide windows.', web: true },
      {
        text: 'New: Queue next on a behavior lines up other behaviors in Up next on Routines when you log it.',
        screen: 'Home',
        linkPhrase: 'Routines',
      },
      {
        text: 'New: Auto-log at places on a behavior logs the time you spend at any of your saved places.',
        screen: 'SavedPlaces',
        linkPhrase: 'saved places',
      },
    ],
  },
  {
    date: '2026-12-24',
    items: [
      {
        text: 'New: a Journal with a blank page every day and a goal of 750 words. Open it from the Cues tab or Stats.',
        screen: 'Journal',
        linkPhrase: 'Journal',
      },
      {
        text: 'Type [ ] in the Journal for a checkbox, and tap Make it a task to put that line on Tasks too.',
        screen: 'Journal',
        linkPhrase: 'Journal',
      },
      {
        text: 'Type @ in the Journal to link a person, task or behavior, or to create one on the spot.',
        screen: 'Journal',
        linkPhrase: 'Journal',
      },
      {
        text: 'Your Journal hides with Hide private behaviors, and Settings has its word goal and a Markdown export.',
        screen: 'Settings',
        linkPhrase: 'Settings',
      },
      {
        text: 'Settings has a Screen reading test: see which chat and Claude project names Recupero can read.',
        screen: 'Settings',
        linkPhrase: 'Settings',
      },
      {
        text: 'Add, edit or delete saved places right from the Sunlight screen, under Settings.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight screen',
      },
      {
        text: 'Deleting a session on the Sunlight screen now joins the pauses around it.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight screen',
      },
      {
        text: 'Tapping Pause on the Sunlight screen now stops counting at once and removes the notification.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight screen',
      },
    ],
  },
  {
    date: '2026-12-23',
    items: [
      {
        text: 'Try Mind and Body health bars: turn them on in Health bars settings, and they start from your whole history.',
        screen: 'HealthBarsSettings',
        linkPhrase: 'Health bars settings',
      },
      'Low needs and short sleep hurt your health bars. Sleep, calm hours and sunlight heal them.',
      'Workouts and Cardio cost Body health, and a good night pays back more than they cost.',
      {
        text: 'Pause a need that does not apply right now with the pause button on its screen, like Tidiness away from home.',
        screen: 'Tidiness',
        linkPhrase: 'Tidiness',
      },
      {
        text: 'Adenosine screen Sleeps table now fits the phone, with no cut-off times or "..." in headers.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine screen',
      },
      {
        text: 'Tapping an urge on the Cravings tab opens its own screen: set how strong it is, or start Ride it out.',
        screen: 'Cravings',
        linkPhrase: 'Cravings tab',
      },
      'Each urge learns how fast it builds from your check-ins and all your past ride-out ratings.',
      {
        text: 'Urge bars on the Cravings tab now show your check-in right away, matching the urge screen.',
        screen: 'Cravings',
        linkPhrase: 'Cravings tab',
      },
      {
        text: 'Adenosine screen look-back is now a ruler you drag to any number of days, with the old quick buttons.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine screen',
      },
      {
        text: 'Adenosine screen graph lines now start at the left edge, and long dates no longer wrap.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine screen',
      },
      {
        text: 'Adenosine screen now shows Sleeps first, then the graph right above the settings, and How it works last.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine screen',
      },
      {
        text: 'Adenosine screen Sleeps list is now a table with From, To, Asleep, Before and After columns.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine screen',
      },
      'Need notifications now keep the behavior name as you typed it ("since your last Deadlock").',
    ],
  },
  {
    date: '2026-12-22',
    items: [
      'Switching tabs no longer leaves old copies of screens running, so the app stays quick the longer you use it.',
      {
        text: 'The Timer screen does less work each second while a timer runs.',
        screen: 'Timer',
        linkPhrase: 'Timer screen',
      },
      'Opening the app and syncing with your other device no longer redraw every list when nothing changed.',
      {
        text: 'The Cravings screen no longer redraws every second while you ride out a craving.',
        screen: 'Cravings',
        linkPhrase: 'Cravings screen',
      },
      {
        text: 'Opening the app away from your saved places no longer sends a burst of Sunlight "Left" alerts.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight',
      },
    ],
  },
  {
    date: '2026-12-21',
    items: [
      {
        text: 'Body log: arms sit under Upper body and legs under Lower body, and a lone box matches the others.',
        screen: 'Measurements',
        linkPhrase: 'Body log',
      },
      'Stats: the Body card now has the same gap above and below it.',
      {
        text: 'Body log: tape boxes sit under Arms and legs and Torso, with Left and Right side by side, all the same width.',
        screen: 'Measurements',
        linkPhrase: 'Body log',
      },
      "Log from one measurement's screen now shows only that measurement in the sheet.",
      {
        text: 'Reminder toasts and unlock banners are now compact cards centred over the page, not bars across the window.',
        web: true,
      },
      {
        text: 'The Tasks select bar and the Log weigh-in and checklist buttons no longer stretch across the whole window.',
        web: true,
      },
      {
        text: 'The web sidebar now shows "Update ready" when a new version is out, and tapping it reloads the page.',
        web: true,
      },
      {
        text: 'The web sidebar now warns "Extension outdated" above your account when the browser extension needs updating.',
        web: true,
      },
      'Edit Behavior: changing Undesirable, Neutral or Desirable now keeps the Save button enabled.',
      {
        text: 'Auto-track website now lists the sites your browser extension saw, so you can pick one.',
        web: true,
      },
      {
        text: 'Opening a need from the Cravings screen no longer flashes white before it slides up.',
        screen: 'Cravings',
        linkPhrase: 'Cravings screen',
      },
      {
        text: 'Adenosine and Sunlight titles now sit next to the back button like other screens.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine',
      },
      {
        text: 'Body and measurement titles now sit next to the back button too.',
        screen: 'Measurements',
        linkPhrase: 'Body',
      },
      {
        text: 'The NEW badge in Patch notes now sits inside the text instead of pushing it right.',
        screen: 'PatchNotes',
        linkPhrase: 'Patch notes',
      },
      'Recupero can now count which screens and features you use in PostHog, once a PostHog key is set up.',
      'Pulling the app timer overlay off the screen edge no longer makes it jump; it stays under your finger.',
    ],
  },
  {
    date: '2026-12-20',
    items: [
      'Ride it out now sits on its own line under Log so it is no longer cut off.',
      'The XP bar shrinks to keep its gap when a long rank like SSS++++ is shown.',
      'Ranks above SSS+ now show an extra + on the rank pill for each level.',
      'A rank up you already saw on your phone or the web no longer shows again on the other.',
      'Picking an app for auto-track fills the behavior name and icon if they are empty.',
      'A newly auto-tracked app fills in its usage from the last 7 days.',
      {
        text: 'Sunlight tells you when it sees you arrive at or leave a saved place. Turn it off in Sunlight settings.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight settings',
      },
    ],
  },
  {
    date: '2026-12-19',
    items: [
      {
        text: 'Recupero now opens without internet from a saved copy, with all your data, and syncs once you are back online.',
        web: true,
      },
      {
        text: 'New Body screen: log your weight and tape measurements and see the weekly trend. Open it from the Stats tab.',
        screen: 'Measurements',
        linkPhrase: 'Body screen',
      },
      'Tag workouts with the muscles they train (in the category or behavior form), and each tape measurement waits 48 h after those muscles’ last set.',
      {
        text: 'The Body screen shows which measurements are ready, and readings taken too soon are marked early and left out of your changes.',
        screen: 'Measurements',
        linkPhrase: 'Body screen',
      },
      {
        text: 'The Adenosine chart now has a smooth trend curve through the jagged line, so the overall direction is easy to see.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine chart',
      },
      'A dismissed app timer overlay now stays hidden, even after opening Recupero, until you tap Show overlay in its notification.',
      'Dragging the overlay off the screen edge opens the full card, and it now follows your finger over a fully rounded Dismiss.',
    ],
  },
  {
    date: '2026-12-18',
    items: [
      'The app timer overlay has an Other chip for time that is not any of your sub-behaviors.',
      'The leave-app summary now slides in from the top, sits higher, and swipes up to dismiss. Only Change opens Recupero.',
      'Sub-behavior chips on the app timer overlay show their icon (e.g. Recupero, Lyricsionary) instead of a dot.',
      'The app timer overlay now stays dismissed when you switch apps.',
      'Routines Timeline: flipping the order no longer starts a sync. The order is kept on each device.',
      {
        text: 'New browser extension logs time on websites from your computer. Get it in Settings.',
        screen: 'Settings',
        linkPhrase: 'Settings',
        web: true,
      },
      'Website logs counted on a computer show a small laptop icon.',
    ],
  },
  {
    date: '2026-12-17',
    items: [
      'The Log button on a behaviour no longer gets cut off next to Ride it out.',
      {
        text: 'Running timers now sync between phone and web, and show up on the other within seconds.',
        screen: 'Timer',
        linkPhrase: 'Running timers',
      },
      {
        text: 'Timer screen: your current rank now sits next to the next-rank time instead of floating off to the side.',
        screen: 'Timer',
        linkPhrase: 'Timer screen',
      },
      { text: 'The time picker follows your 12 or 24 hour setting, with AM and PM in 12 hour mode.', web: true },
      'Rest timer: pick Off for a behavior, and type any rest length instead of choosing from a few.',
      'The rest timer counts from the time of the log, not from when you press Log.',
      {
        text: 'Fitbit can now be connected on web from Adenosine and Brain/Body Energy; it signs out after an hour.',
        web: true,
      },
      'XP decay now takes all the logs of your oldest day at once; a day starts when your Sleep log ends.',
      { text: "Replacing a picture icon's background now works in the Icon Editor.", web: true },
      { text: 'Tasks side lists (To buy, Got it, Someday) now have gaps between cards.', web: true },
      {
        text: 'Logs now earn ×2 XP after you wake, fading through the day; the chip on Routines shows it now.',
        screen: 'Home',
        linkPhrase: 'Routines',
      },
      'The Log button shows a "+n Bonus XP" chip, and log cards show each log\'s wake-up multiplier.',
      {
        text: 'Wake-up bonus settings: how long ×2 lasts and your target sleep.',
        screen: 'Settings',
        linkPhrase: 'Wake-up bonus settings',
      },
      'XP bars and log XP now show whole numbers, no decimals.',
      'While you were away no longer lists behaviors as decayed when only the wake-up bonus was still loading.',
      'The time buttons in While you were away are no longer cut off at the bottom.',
      { text: 'While you were away shows "x more" with an arrow when more rows are below.', web: true },
      {
        text: 'Routines Timeline now shows your Fitbit sleep with its stages, then a Wake Up node.',
        screen: 'Home',
        linkPhrase: 'Routines Timeline',
      },
    ],
  },
  {
    date: '2026-12-16',
    items: [
      {
        text: 'Behavior Log buttons are compact at the bottom right; shortcut hints slide open on hover or Ctrl.',
        web: true,
      },
      {
        text: 'The running timer now sits in the side menu, and shrinks to a small ring on the narrow rail.',
        web: true,
      },
      { text: 'Dragging the sidebar edge to resize it no longer highlights text on the page.', web: true },
      'The side menu now shows on narrower windows (600px and up), in portrait too.',
      {
        text: 'Screens now use one column in portrait and always at least two side by side in landscape.',
        web: true,
      },
      'The "Update ready · restart" menu row shows the same red dot as the ⋮ button.',
      'The rank up dialog now shows the old rank, then pops the new rank in, and no longer shows a Lv number.',
      { text: 'The rank up confetti now covers the whole window and starts from its left edge.', web: true },
      { text: 'The browser tab shows ⏱ in front of its title while a timer is running.', web: true },
      'The category icon in Behavior Details now looks like the Routines card and sits next to the name.',
      'The rest timer is off by default: a behavior only shows it when its category has it on.',
      'In the log list, the duration is now small gray text next to the start-end time.',
      'Old logs whose note was exactly a task name are now linked to that task instead.',
      'Edit log now always has a Task field, even if the category had none.',
      { text: 'The Match notes to tasks dialog is now a centered window instead of full width.', web: true },
    ],
  },
  {
    date: '2026-12-15',
    items: [
      {
        text: 'In the behavior form, flat XP per log now sits under Track duration, and hint text is easier to read.',
        screen: 'BehaviorForm',
        linkPhrase: 'behavior form',
      },
      'The needs-filled card is now a compact toast on wide screens, and Settings has a Preview button for it.',
      'New rest timer: turn it on for a category (e.g. Workout) and it counts down after each set you log.',
      'Tap the level XP pill on a behavior to preview its rank up dialog.',
      'The rank up dialog animates smoother on phones.',
      'A red dot shows on the ⋮ menu when an update is ready to restart into.',
      { text: 'Back still works after you reload the page.', web: true },
      'Tapping a bottom or side menu button now opens that screen on top, so Back returns to where you were.',
      { text: 'Esc closes open dialogs, then goes back.', web: true },
      'The blue syncing ring is bigger, so it no longer touches the cloud icon.',
      'XP decay can now count hours logged per day, week or month, and XP can be a flat amount per log. A missed day decays all its logs.',
      'Behavior details now show its running or paused timer, and Start timer opens it instead of restarting.',
      'Icon picker on web: emoji grid fixed, Image search opens a tab and picks up the copied link, Apps lists phone apps.',
    ],
  },
  {
    date: '2026-12-14',
    items: [
      {
        text: 'Timer screen: pick a sub-behavior to split the time; full names show when they fit.',
        screen: 'Timer',
        linkPhrase: 'Timer screen',
      },
      {
        text: 'Timer screen on wide windows: buttons in a top bar, ring beside a Today strip, level and sessions cards.',
        screen: 'Timer',
        linkPhrase: 'Timer screen',
      },
      'Sunlight: a long stay in one spot inside a session now shows a "Cut out" button to stop counting it.',
      'The "Level up" dialog and its Settings preview now say "Rank up".',
      'A saved log with Before filled in now opens in Formula mode, ready for After.',
      'Behavior log: a collapsed Cues row now shows the cue you picked, even if it was hidden before.',
      'Behavior details: the stats card always shows its compact row; the expand arrow is gone.',
    ],
  },
  {
    date: '2026-12-13',
    items: [
      {
        text: 'Cravings: a running craving you discard or delete stays gone, instead of coming back after a sync.',
        screen: 'Cravings',
        linkPhrase: 'Cravings',
      },
    ],
  },
  {
    date: '2026-12-12',
    items: [
      'Web: Sunlight no longer tries to track or asks for location there. It just shows the minutes synced from your phone.',
      'Cravings: a craving still running ends by itself at the next log of that behaviour, auto-logged games included. Edited cravings can change the date too.',
      'A small cloud by your balance shows sync: waiting, syncing, then a green check. On the web, it is under your name in the sidebar.',
      {
        text: 'Cravings: tap a Recent craving to fix its start, end or how it went. While riding one out, tap Started to change it.',
        screen: 'Cravings',
        linkPhrase: 'Cravings',
      },
      'Web: the sidebar now stays beside every screen, not only the main tabs.',
      {
        text: 'Ride it out now counts up like a stopwatch, with your longest ride to beat. Start one from Cravings.',
        screen: 'Cravings',
        linkPhrase: 'Cravings',
      },
      "A cooked pot now shows inside its dish's card on Routines, with what's left and Log a portion.",
    ],
  },
  {
    date: '2026-12-11',
    items: [
      'App icons and pictures with a replaced background now sync, so they show in the browser version too.',
      {
        text: 'Recupero runs in the browser now, and Cloud sync in Settings keeps it in step with the phone.',
        screen: 'Settings',
        linkPhrase: 'Cloud sync in Settings',
      },
      'One Google sign-in now sets up both Cloud sync and Google Health on the phone.',
      {
        text: 'Sunlight screen: pause until a time you pick when inside a vehicle, where a pinned pause ends at once.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight screen',
      },
      {
        text: 'Sunlight: tap a session that is still going to change its start time.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight',
      },
      {
        text: 'Sunlight: with Outside Mode on, an Already outside button starts counting you as outside while you are still near home.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight',
      },
    ],
  },
  {
    date: '2026-12-09',
    items: [
      {
        text: 'Opening the Sunlight screen now checks your location at once and starts counting if you are outside.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight screen',
      },
      {
        text: 'Level-ups now show a dialog with the behavior and its XP bar filling, including app usage while away.',
        screen: 'Settings',
        linkLabel: 'Preview',
      },
      'Behavior log: picking a start or end time in the future now shows a toast and sets it to now.',
      'Behavior log: switching a Manual value to Formula now fills Before with it (unless Before is already set).',
      'Sunlight settings: set how long you must stay inside a place before it stops the outdoor count, so driving past is ignored.',
      'Sunlight settings: set the exit distance, and the map now shows separate enter and exit circles.',
      'Cook a meal: you can now create a new behaviour from the search box when picking what to track.',
      "Cook a meal: Cooked as now lists all its logs with this cook's total time.",
      'Cook a meal: switching between Fold and Tabs no longer leaves the ingredients blank.',
      'Cook a meal: swipe an ingredient left to remove it (asks to confirm).',
      'Cook a meal: using less of a logged ingredient turns its log into Before - After, so After shows what is left.',
      'Cook a meal: add the same ingredient twice, or pick a log of it (e.g. bought) to use.',
      'Cook a meal: ingredient logs picked this way stop counting macros in daily totals.',
      'Cook a meal: a second cooking timer on the same day no longer counts as the last time.',
      'Clock time pickers now follow your 12h/24h time format setting.',
      'Log screen time boxes now show AM/PM as small gray text so the time is no longer cut off.',
    ],
  },
  {
    date: '2026-12-08',
    items: [
      'Log screen: the keyboard no longer keeps popping back up, swipe the form to hide it, and typing is smoother.',
      {
        text: "Adenosine now follows the sleep-science curve and shows how much sleep gets you rested, so you don't oversleep.",
        screen: 'Adenosine',
        linkPhrase: 'Adenosine',
      },
      {
        text: 'Adenosine settings: pick how far back it reads your sleeps (7 days up to 1 year).',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine settings',
      },
      {
        text: 'Adenosine no longer piles up huge numbers over days with no sleep logged; it starts fresh after a 2-day gap.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine',
      },
      {
        text: 'Adenosine shows which sleeps it read, and can import older Fitbit sleep for the window you pick.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine',
      },
      {
        text: 'Adenosine "Hit max (red)" now shows how long ago you first went red, even days back.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine',
      },
      {
        text: 'The Adenosine chart now covers your whole look-back window, not just 3 days.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine chart',
      },
      'Body Energy and Adenosine now have the Fitbit sync row (Sync now) at the bottom, like Brain Energy.',
      "Icon picker's Apps tab now includes Recupero's own icon.",
      'Sub-behavior filter chips now show every full name, with the rank centered.',
      'Log inputs show the last 3 values you logged and how long ago (like 7h or 1d); tap one to fill it.',
      'Meal batch cards now show the full meal name on its own line.',
      'Routines: new "Decays soonest" sort shows behaviors about to lose XP first.',
      'Routines: "Decays soonest" hides behaviors that have no XP or decay.',
    ],
  },
  {
    date: '2026-12-07',
    items: [
      'Routines: fixed the keyboard popping up and down while the Decay filter is on, by making XP decay much faster to work out.',
      'Routines sort menu: Groups switch shows grouped behaviors as one card or each on its own.',
      'Most logged here is faster on the Routines and log screens.',
      "Projects: a Task node can be marked complete (or undone) without a task, and Pick a task starts with the node's name.",
      "Icon picker has an Apps tab: pick an installed app's icon.",
      'Behavior details: the stats, Deadlock card and chips now scroll up with the log list.',
      'Behavior log list sections (Today, Yesterday) now follow the calendar day, not the day cut-off.',
      'Nutrient values on the log screen are now a compact table, one line each.',
      'The need-filled popup now sits below the header and filters, and names the app or behavior and how long.',
      '"While you were away": need drops now show a % sign, like −8%.',
      'The "..." menu at the top has "While you were away" to see it again, and the dialog has 1h to 1mo tabs.',
      'Opening the app shows "While you were away": needs that dropped and behaviors that lost XP or rank.',
      '"While you were away": the faded part of a bar now has rounded ends.',
      {
        text: 'Settings has Pop and Bar animation speeds for it, plus a Preview button.',
        screen: 'Settings',
        linkPhrase: 'Settings',
      },
    ],
  },
  {
    date: '2026-12-06',
    items: [
      'Log form: a small -1m button next to the time moves it back one minute per tap (not on start-end logs).',
      'XP decay can now use a longer period, like 1 time per 3 days, in the behavior form.',
      'Behavior screen: the Today time chip follows your day cut-off, and Week and Month chips sit beside it.',
      {
        text: 'Deadlock: logs every match you play from your account id, and a new "After a Deadlock match" reminder can nudge you to work out.',
        screen: 'Settings',
        linkPhrase: 'Deadlock',
      },
      'Long-press "Matches log to" in Deadlock settings to open that behavior\'s details.',
      'The Deadlock behavior page has a Sync now card, so you can sync and check the logs right there.',
      'Deadlock now syncs from Blitz, so custom and bot matches and newer games show up.',
      'Deadlock settings: the list of matches found is now collapsible.',
      'The Blitz test in Deadlock settings now shows the matches it reads as log previews.',
      'Deadlock settings: new "Experiment: scrape Blitz" tests reading your Blitz profile inside the app.',
      'Deadlock match logs show the hero card on the left, outlined cyan for a win and orange for a loss.',
      'Deadlock matches now show hero, Victory or Defeat, mode and KDA on the log and in Deadlock settings.',
      'Deadlock settings list the matches found when you sync, and which were logged.',
      'Deadlock behavior picker is full screen, and long-pressing a behavior there opens its details.',
      'Routines sort menu: new "Most logged here" lists what you log most at the saved place you are in, or one you pick.',
      {
        text: 'New Adenosine bar under Brain Energy: hours of sleep pressure, red at 16h, and 8h of sleep clears 16h.',
        screen: 'Adenosine',
        linkPhrase: 'Adenosine bar',
      },
      {
        text: 'Needs settings and the decay time dialog now show how many % each need drops per hour.',
        screen: 'NeedsSettings',
        linkPhrase: 'Needs settings',
      },
      'Edit behavior: add sub-behaviors (e.g. Claude → Recupero / Lyricsionary / Others), each with its own XP or time only.',
      'Logs: notes that name a task offer "Link to <task>?", and the ⋯ menu has Match notes to tasks for old logs.',
      'Floating timer: apps with sub-behaviors show a chip per sub; tap one to switch where the time goes (new APK).',
      'Behavior screen: one Decay in / −XP pill, a Today time chip, and the XP bars and Decayed rows are gone.',
      'Behavior screen: compact log rows with duration and XP, a Gaps switch, and sub chips to filter and tag logs.',
      'Behavior screen: gaps between logs are one thin line, and values show as pills like "Reps: 3".',
      'Edit log: date, start, duration and end fit in one row, a For row picks the sub, and cues fold to one row per type.',
      'Routines: meal cards show a ring of how much is left and a chip per portion to log it.',
      'Settings > Reminder toast has a Send test toast button, so you can preview the card and its position without waiting for a reminder.',
      'Routines: new sort button orders behaviors by XP, decay or name, with a Daily/Weekly/Monthly decay filter.',
      'Routines: removed the Desirable/Neutral/Undesirable rank card and its toggle.',
      'Tasks: the done time can no longer be set in the future.',
      'Routines: tap the swap icon after the checklists to reorder them with arrows, and they slide when swapped.',
    ],
  },
  {
    date: '2026-12-05',
    items: [
      'Tasks: fixed a task card going blank after its timer stops.',
      "Tasks: tap a log in a task's log list to edit or delete it.",
      'Brain Energy and Body Energy show a small warning when Fitbit is disconnected.',
      {
        text: 'Cook a meal is redesigned: compact rows, and a Tabs/Fold switch at the top to pick the layout.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: steps show their ingredients in the text and have their own stopwatch, like 0:25/6:00.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: tick a portion to cross it off by hand; the cooked weight now sits under the portions.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: weigh portions to fill the cooked weight, and log each portion from its row (crossed out once logged).',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: Macros now sit between Ingredients and Recipe steps.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: a race bar under Cooked as to beat your last cooking time, which also shows after you stop and log.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: steps pick up their ingredients from the text, and the ingredient picker shows icons and a Confirm button.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: ingredients show "n kcal" instead of "n kcal Calorie".',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: recipe steps are a checklist, with ingredients, a timer and a "meanwhile" mode per step.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: move ingredients up or down, and timers start without leaving the screen.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      {
        text: 'Cook a meal: add recipe steps, or copy a past meal as the recipe.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      'New "App tracking is off" notification reminds you to turn Accessibility back on (needs new APK).',
    ],
  },
  {
    date: '2026-12-04',
    items: [
      'Edit Category: a metadata field can now also live in other categories, e.g. one Spending field.',
      {
        text: 'The Daily screen is now Stats, and its Metadata tab has a new Month view of your daily goals.',
        screen: 'Day',
        linkPhrase: 'Stats',
      },
      'Time pickers now use the Android clock dial, without seconds.',
      "Projects: the Pick a task screen can create a new task, and shows each task's own icon.",
      'Edit Behavior: fields used by a formula (like Before and After) no longer show in Default Values.',
      "Floating timer: the ring shows the task's icon, or the behavior's rank (F to SSS+) instead of the ⭐.",
      "Tasks: logging a timer no longer ticks the task done; the task shows 'n mins logged' instead.",
      'Tasks: long-press a task and tap Logs to see every behavior log made for it.',
      "Timer logs now link the task by itself, so the task's name no longer goes into the notes.",
      {
        text: 'Tasks screen: a new Done tab lists finished tasks, newest first.',
        screen: 'Tasks',
        linkPhrase: 'Tasks screen',
      },
      {
        text: 'Tasks screen: a Search button at the bottom left filters tasks on every tab.',
        screen: 'Tasks',
        linkPhrase: 'Tasks screen',
      },
      'Settings: a download link appears when a newer app build (APK) is on GitHub.',
      'Eat This Much import now keeps decimals, e.g. 2.9g protein instead of 3g.',
      'Social: start a timer for a chat, call or meeting with a person, then stop it to log the time.',
    ],
  },
  {
    date: '2026-12-03',
    items: [
      'Behavior log list: logs with no gap between them now sit directly together, without the "Just now" label and lines.',
      "Floating timer: the ring now shows the running task's icon instead of the ⭐.",
      'Fixed image icons showing as a web link on group pills, project nodes and unlock pop-ups.',
      'Routines: slimmer header with Behaviors / Timeline as the title and one row of smaller category chips.',
      'Routines: the checklist row hides while you scroll down and comes back when you scroll up.',
      'Sunlight: Manual session pills show full lux numbers, plus a new 500 pill.',
      'Sunlight: Pause here now checks your location first and skips the pause if you are at a saved place.',
      {
        text: 'New Projects: skill trees whose nodes unlock as you hit ranks, log counts, macro totals or finish tasks.',
        screen: 'Projects',
        linkPhrase: 'Projects',
      },
      'A project tree can grow down, up, left or right, flip, or switch to a free canvas you drag and zoom.',
      'Levels are now ranks from F to SSS+, each with its own color on the badge and XP bar.',
      {
        text: 'Sunlight: short trips tracked by Outside Mode now stay counted.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight',
      },
      {
        text: 'Sunlight: tap "Add session" in the gap between two places to log it.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight',
      },
      'Sunlight: "Add session" is hidden when the sun is down and clipped to sunrise/sunset.',
      'Tasks: Edit done time now lets you change the date too.',
      'Saved-for-later pills show how long ago you saved them (like 3d), turning orange then red.',
      'Opening a saved log shows when it was saved, with a Use time button to log at that moment.',
    ],
  },
  {
    date: '2026-12-02',
    items: ['Routines cards show a small pill with the group icon and name above the behavior name.'],
  },
  {
    date: '2026-12-01',
    items: [
      "Routines has a Timeline tab: today's logs by time, tap one to edit it.",
      'Timeline logs show how long they lasted.',
      'Timeline ends with a Now node and opens scrolled to it.',
    ],
  },
  {
    date: '2026-11-27',
    items: [
      "A cooked meal's details page now lists the ingredients and amounts used, even after it is archived.",
      'Behaviors added to a stack now show the same metadata as the main log: the Manual | Formula switch (e.g. Weight from Before and After), the unit that follows Weight or Volume, links and calculated values. They are saved the same way, and each behavior remembers Manual or Formula.',
      'Energy is now two needs: Brain Energy (Mood Tired lowers it) and Body Energy (Body Tired lowers it).',
      'Behaviours can have effects, like a workout taking Brain Energy down to 25%, with a heads-up before you log.',
      'Checking in much lower than expected right after a behaviour asks if it did it, and saves that as an effect.',
      {
        text: "The Brain Energy screen lists what lowers or raises it, and suggests one late at night when you can't sleep.",
        screen: 'Need',
        params: { needId: 'energy' },
        linkPhrase: 'Brain Energy screen',
      },
      'Sunlight: arriving uses your place radius, leaving needs a bigger one, so Home stops flickering while you sleep.',
    ],
  },
  {
    date: '2026-11-26',
    items: [
      {
        text: 'Location screen: Save is now a floating button that only appears once you change something.',
        screen: 'LocationEdit',
        linkPhrase: 'Location screen',
      },
      "Sunlight now uses each place's own radius instead of one shared radius.",
      'Decay pill turns green, amber, then red as decay nears, scaled to its hourly, daily, weekly or monthly window.',
      {
        text: 'Checklist items now show as done when you log that behavior from Routines or anywhere else today.',
        screen: 'Home',
        linkPhrase: 'Checklist',
      },
      "Tasks: a task's place shows the place's own icon instead of a pin.",
      'Tasks: a task without an estimate now counts as 5 min.',
      'Tasks: set a Next step so it always starts when the task before it ends.',
      "Tasks: logging a task's timer now marks the task done automatically.",
      'Tasks: the Next step list has a search box.',
      'Tasks: Track duration works without a behavior or app; the ▶ times the task itself.',
      'Tasks: 🚗 Drive button on place tasks logs Driving until you arrive; drives show on the timeline.',
      'Tasks: long-press a place task to log a past drive.',
      'Tasks: the drive node is a card with Start; tap it to edit the estimate or open the route in Google Maps.',
      "Tasks: a leftover task from a past day isn't flagged behind schedule before its time of day today.",
      'Tasks: long-press a task with a place and choose Open in Google Maps.',
      'Tasks: long-press a done task to edit its done time or use another log; un-ticking keeps timer logs.',
      'Tasks: overlapping or late tasks offer to reschedule, pushing the ones after them down only as needed.',
      'Tasks: finished tasks show the time they were actually done instead of the planned start.',
      'Needs: roomier top-up chips, and a time chip to add an unlogged top-up to any date and time.',
      "Maps now show each place's own icon instead of the red pin.",
      'Tasks: set a date, start time, estimate and deadline; the card turns red when the deadline comes.',
      'Tasks: a task with a started timer turns blue and moves to the top; ticking it opens the Timer to log first.',
      'Today timeline: shows when a need is about to turn low, unless it is already low.',
      'Tasks: a deadline can now have a time; the card turns red once it passes.',
      'Tasks: Today is now a timeline by start time with a Now marker; late tasks turn red and offer a new start.',
      "Tasks: pick a contact's home (with a map pin) as the place for a task.",
      'Tasks: pick a place by adding a new saved place right from the task editor.',
      'Icon picker: each word of the name gets its own emoji suggestion; tap one to use it.',
    ],
  },
  {
    date: '2026-11-24',
    items: [
      'Emoji search now shows every match in one list, best match first ("bed" finds the bed).',
      'Weight-style fields in the Behavior Log now start as Manual instead of Formula.',
      'Tasks: swipe a task right to log "Bugged me +1" at any time; the hottest rise to Fix first.',
      'Tasks no longer show stars.',
      'Saved-for-later logs now keep their stacked behaviours and log them together.',
      'Wake up reminders now fire when your Fitbit sleep ends (checked when you open the app).',
      'Social saves profile pics from WhatsApp, Messenger and Instagram chats, to give to your people (needs a new APK).',
      'Editing a log now moves the behaviours stacked with it to the same time and cues.',
      {
        text: 'Needs settings show body words as text, with an Edit button to change them.',
        screen: 'NeedsSettings',
        linkPhrase: 'Needs settings',
      },
      {
        text: 'Cravings now has Urges: bars for coping behaviours that rise until you do them. Long-press one to tune it.',
        screen: 'Cravings',
        linkPhrase: 'Cravings',
      },
      {
        text: 'Needs moved from Cues to Cravings, with a "By need" view that groups urges under the need they cope for.',
        screen: 'Cravings',
        linkPhrase: 'Cravings',
      },
      {
        text: 'Cues rows show XP as text only, without the bars.',
        screen: 'Cues',
        linkPhrase: 'Cues',
      },
      {
        text: 'Tasks can now have a one-off place picked on a map, without saving it to your places.',
        screen: 'Tasks',
        linkPhrase: 'Tasks',
      },
    ],
  },
  {
    date: '2026-11-23',
    items: [
      "Sunlight now follows your day cut-off, so before 4 AM it still shows yesterday's total.",
      {
        text: 'The Hunger screen has a new Calorie balance card: food kcal versus kcal burned, for 1, 7 or 30 days.',
        screen: 'Need',
        params: { needId: 'hunger' },
        linkPhrase: 'Hunger screen',
      },
      {
        text: 'On the Hunger screen, "Ate something you didn\'t log?" now adds kcal instead of percent.',
        screen: 'Need',
        params: { needId: 'hunger' },
        linkPhrase: 'Hunger screen',
      },
      {
        text: 'Number fields can now be a formula, like Before - After. Set it in Edit category.',
        screen: 'CategoryForm',
        linkPhrase: 'Edit category',
      },
      'Formula fields have a Type | Formula switch when you log. Formula fills in the result for you.',
      'You can log with only Before filled and add After later.',
      {
        text: 'Unfinished tasks on the Tasks screen show the total time spent on them.',
        screen: 'Tasks',
        linkPhrase: 'Tasks screen',
      },
      {
        text: 'Categories can now hold a Task, Behavior or Person field. Set it in Edit category, then pick one when you log.',
        screen: 'CategoryForm',
        linkPhrase: 'Edit category',
      },
      'Logging from a task now links the task to the log if its category has a Task field. Backups include your people.',
      'The task editor has a new Icon row to pick an emoji, Mix or image.',
    ],
  },
  {
    date: '2026-11-22',
    items: [
      {
        text: "On a need's What helps list, a behavior can now fill the need by minutes, e.g. 100 min of a game = Full.",
        screen: 'Need',
        params: { needId: 'fun' },
        linkPhrase: "need's What helps list",
      },
      "In a person's dialog, Met in person, Call / video and Message now let you pick when it happened.",
    ],
  },
  {
    date: '2026-11-21',
    items: [
      'Behaviors linked to an app or website now turn on Track duration and Track XP by themselves.',
      "The birthday field can be typed in your phone's date order, with a calendar button.",
      'The birthday picker now goes back before 1970.',
      'The image browser has a Desktop mode button, and you can type a web address in its search box.',
      'Fixed the automatic timer overlay disappearing right after opening an app.',
      'Long-press a behavior › Move logs to… moves or merges its logs into another behavior.',
      {
        text: 'Tapping Tidiness on Cues opens the new Tidiness screen: rooms and spots that each get messy at their own speed.',
        screen: 'Tidiness',
        linkPhrase: 'Tidiness screen',
      },
      'Tidiness floor plan: tap Edit to move and resize rooms and spots.',
      'Tidiness spot sheet: log or time its cleaning, mark it clean, or say how messy it is now.',
      'In Cook a meal, the base behavior card has a play button for its timer.',
      'Tasks: long-press › Select to edit several tasks at once.',
      {
        text: "The Social need screen's person dialog now has the full icon editor, a map for the address and a birthday picker.",
        screen: 'Need',
        params: { needId: 'social' },
        linkPhrase: 'Social need screen',
      },
      'Social auto-log: WhatsApp and Messenger messages from people on your list count as contact (needs a new app install and Notification access).',
      {
        text: 'The Social need screen has a People strip showing how long since you last talked to each person.',
        screen: 'Need',
        params: { needId: 'social' },
        linkPhrase: 'Social need screen',
      },
      'The Mood screen and mood check-in sheet end with an "Add mood" tile.',
      'You can set when a body sensation started.',
      'The Body check-in screen and sheet end with an "Add sensation" tile.',
      'In Cook a meal, picking a base behavior fills the meal name. Create batch is now a floating button.',
      'In the ingredient picker, ticked ones stay at the top of the list.',
      'In Cook a meal, the "Showing ..." button now opens a list of macros.',
      'In Cook a meal, each ingredient shows its own unit (g or ml).',
      'In Cook a meal, tap "Showing ..." to switch which macro shows under each ingredient.',
      'The top-right cog is now a "..." menu with Check for updates, Patch notes and Settings.',
      'In Cook a meal, the base behavior card shows its running timer.',
      "In Cook a meal, press and hold an ingredient's icon or name to open its details.",
      'The Cook a meal button on Routines has a chef hat icon.',
      {
        text: 'Cook a meal can now be cooked as a behavior you pick, with its timer logged on it. Ingredients have a play button too.',
        screen: 'MealBatchForm',
        linkPhrase: 'Cook a meal',
      },
      'In Cook a meal, the ingredient picker has a "Create" row when your search finds nothing.',
      'Opening an app that fills a Need now shows the floating timer by itself (needs the new app version and "Display over other apps").',
      'You can turn on Track duration without Track XP.',
      'Tapping a log start or end time opens wheels for hours, minutes and seconds.',
      'Selected tiles in the mood and body pickers have a clearer outline.',
      'In the task dialog, picking an app or an app behavior ticks Track duration.',
      {
        text: 'On the Timer screen, tap "since 5:08 AM" to set the start time. "Start another timer" is no longer hidden by the navigation bar.',
        screen: 'Timer',
        linkPhrase: 'Timer screen',
      },
      'Firefox website tracking works in newer versions and forks. A new "What does the watcher see?" button helps debug it (needs a new install).',
      'Adding or editing a task opens a dialog over the Tasks screen.',
      'Tasks can have an app; the ▶ button opens it with a timer.',
      'New "Track duration" checkbox on tasks adds a ▶ timer button.',
      'A timer that opened an app now stops 2 minutes after you leave it.',
      '"Choose an app" is now one full-screen list everywhere, with your most-used apps first.',
    ],
  },
  {
    date: '2026-11-20',
    items: [
      {
        text: 'The Cues check-in sheets now let you pick several tiles, then tap Log.',
        screen: 'CheckIn',
        linkPhrase: 'check-in',
      },
      {
        text: 'Body sensations can lower a need by name, e.g. itch or sweat lowers Hygiene. Edit the words in Needs settings.',
        screen: 'NeedsSettings',
        linkPhrase: 'Needs settings',
      },
      "Timed logs in a need's Logged today list now show their duration and start - end time.",
      'New reminder: "After logging" can pick a whole behavior group.',
      'After-logging reminders now also start on "Save for later".',
    ],
  },
  {
    date: '2026-11-19',
    items: [
      'Searching "What helps" on a need keeps the search box above the keyboard.',
      'Saved-for-later pills are now only as wide as their name.',
      {
        text: 'Needs settings: Sort arrows now work, plus a Manual order / Lowest % first switch.',
        screen: 'NeedsSettings',
        linkPhrase: 'Needs settings',
      },
      'The timer chip on Routines is now a round ring, and slides straight down and up on scroll.',
      {
        text: 'After an update restarts the app, it opens Patch notes with a NEW tag on what is new.',
        screen: 'PatchNotes',
        linkPhrase: 'Patch notes',
      },
      {
        text: 'Needs like Hunger and Sunlight now open as full screens, and Back returns to the need.',
        screen: 'Sunlight',
        linkPhrase: 'Sunlight',
      },
      'Cook a batch is now called Cook a meal.',
      {
        text: 'New reminder, Add location and Add item in the Shop are now floating + buttons.',
        screen: 'Shop',
        linkPhrase: 'Add item in the Shop',
      },
      'App and site logs less than 3 minutes apart now join into one log. Change it in Settings > Join app logs closer than.',
      'Cook a meal is now a button above Add behavior on Routines, shown on the Food category. Pick categories in Settings.',
      'Tasks has 3 tabs now: Today, Shopping and Later.',
      "Today's 3: pick up to 3 tasks a day; finishing all 3 gives +5 stars and a streak day.",
      'Every task now earns stars and money, shown as a +★ chip.',
      "Long-press a task for its menu: Edit, Today's 3, move, or Delete.",
      'Shopping: tick an item when bought and it moves to "Got it".',
      {
        text: 'New Settings option "Shopping timer app": the play button on a Shopping task opens that app with a timer.',
        screen: 'Settings',
        linkPhrase: 'Settings',
      },
      'Task tick boxes are rounded squares. Only the box ticks a task; tapping elsewhere opens its menu.',
      'Meal batch ingredients now get their own log, without counting toward Hunger.',
      'The running-timer pill shows the full time once past an hour.',
      {
        text: 'In Needs settings, a need can fill from several metadata fields and categories at once.',
        screen: 'NeedsSettings',
        params: { needId: 'movement' },
        linkPhrase: 'Needs settings',
      },
      {
        text: "The icon picker's Image tab uses a copied image link, or opens Google Images.",
        screen: 'Settings',
        linkLabel: 'Settings',
      },
      "Tap a behavior's name on its Log or Details screen to rename it.",
      {
        text: 'Every need screen has a Settings cog that opens Needs settings for that need.',
        screen: 'NeedsSettings',
        params: { needId: 'fun' },
        linkPhrase: 'Needs settings',
      },
      {
        text: 'Patch notes now have a checkbox on every line, and some lines link to the screen that changed.',
        screen: 'PatchNotes',
        linkPhrase: 'Patch notes',
      },
      'Fill rates have a linked "% per min" field next to minutes.',
      'An app can fill a need only while playing music or video, e.g. Spotify for Fun (needs a new install and Notification access).',
      "The app picker shows each app's icon (needs a new install).",
      'Tracked websites can have a friendly name like "Reddit".',
      "Logging something that fills a need now shows a card with the need's bar filling up.",
      'The Sunlight notification bar is now yellow with rounded ends (needs a new install).',
      'The Outside Mode notification has a Stop button.',
      'Timed logs can run past midnight.',
      'Running timers now float over other apps. Drag to move, swipe up to dismiss, tap to return.',
      'Apps and websites in a need show their real icon.',
      'Set how many minutes of an app or website fill a need to 100%.',
      'Needs can fill from app and website usage: open a need and tap "Fill … from an app or website".',
      'Cardio and Sunlight show progress like 0/30m on one line.',
      {
        text: 'You can run several timers at once. Tap Start another timer on the Timer screen.',
        screen: 'Timer',
        linkPhrase: 'Timer screen',
      },
      'Needs fill up live while a behavior timer runs, and go back if you cancel it.',
      'You can change the icon of any need in Settings > Needs.',
      {
        text: 'Settings > Needs has a Sort button to order your needs.',
        screen: 'NeedsSettings',
        linkPhrase: 'Settings > Needs',
      },
      'Every main tab has the same header with a Settings cog. Home is now titled Routines.',
      'Search is now a round button at the bottom left of Routines. Cook a batch moved to New behavior.',
      'Cues and Cravings no longer show a Back arrow.',
      'Needs: tap a log amount in Logged today to correct it.',
      'Needs: a Custom button lets you type your own check-in or top-up number.',
      'Needs: you can remove a check-in from Logged today or the chart.',
      'Needs: the screen shows its icon and title next to Back, leaving more room for the chart.',
      'Cues: a new Check-in card shows your mood and body, and logs how you feel in one tap.',
      {
        text: 'Check-in streak and XP: logging mood or body levels up Check-in and keeps a daily streak.',
        screen: 'CheckIn',
        linkPhrase: 'Check-in',
      },
      'Check-in nudges (off by default): a notification with mood buttons, plus an optional streak-saver at 21:00.',
    ],
  },
  {
    date: '2026-11-18',
    items: [
      'Habit reminders (After logging X) now show as a card inside the app when it is open, instead of a notification. The card shows the suggested behaviour with a countdown ring and buttons: Later, Log, and Start timer. A reminder with buttons you do not answer in 10 seconds becomes a normal notification. Settings > Reminder toast lets you turn it off or put it at the top or bottom.',
      'Sunlight: a new yellow graph shows the estimated light level from sunrise to sunset, with the time you spent outside in solid yellow. Tap a day in the past-week chart to see its graph too.',
      'Cook a batch: the new Weigh button on a batch card takes what is really left in the pot. The cooked weight becomes eaten + leftover (water that evaporated drops out) and the macros per 100 g, including logged portions, are recalculated.',
      'The emoji on the small saved-for-later circle is now centred and no longer cut off.',
      'Home header: the title is slightly smaller and the icons are packed closer together, so the first icon no longer touches the title.',
      'Cook a batch: the cooked weight fills itself in from the total of the ingredients until you type your own. A link puts the total back.',
      'Fixed the bookmark badge on the small saved-for-later circle being cut off.',
      'Saved for later items now float as small pills above the Add behavior button (a bookmark marks them) instead of a card on Routines. Tap one to open its log form and add more details (it stays saved if you go back); long-press to log it now or discard it. They shrink while you scroll down, and with more than 3 you see the 2 newest plus a +N more button that lists them all.',
      'The bottom navigation bar no longer has a dark gap above it, and the Add behavior button text is now centred.',
      'The Add behavior button is now a smaller floating button on the right that shrinks to a plus circle while you scroll down and expands again when you scroll up, so it takes less space.',
      'Searching for a behaviour with no results, then tapping Add behavior, now fills in the name with your search.',
      'While typing a new behaviour name, existing behaviours with a similar name appear below it after a short pause, so you do not create duplicates.',
      'On the reminder screen, the selected place now moves to the top of the place list with a smooth animation.',
    ],
  },
  {
    date: '2026-11-17',
    items: [
      'Every map (Sunlight, place editing and place previews) has a new expand button in the top-right corner that opens it full screen, with a close button to go back.',
      'The Energy sheet now has Connect Fitbit and Sync now at the bottom.',
      'Save for later: on a behaviour\'s log form, the new bookmark button keeps the amount and details you entered without logging. It shows under "Saved for later" on Routines and on that behaviour; tap Done to log it at the time you finish, or tap it to adjust the amount or time first.',
    ],
  },
  {
    date: '2026-11-16',
    items: [
      'Cook a batch: the new pot button on Routines turns a home-cooked pot into one food. Pick the ingredient behaviours, weigh each raw, enter the cooked weight, and log each portion by its weight to get its macros.',
      'A batch card shows how much is left in the pot. Edit batch changes the ingredients (past portions are recalculated) and Finish batch archives it when it is eaten.',
    ],
  },
  {
    date: '2026-11-15',
    items: [
      'Activity: fixed lots of false "Left <place>" events (e.g. 996 Space) that showed up when you had never been there, often right after adding a reminder. A "Left" now only counts if the app saw you arrive first.',
      'New reminder: the place and behaviour lists scroll inside a limited height and have a search box, and choosing a place shows it on a map.',
      'New reminder: you can now pick no behaviour and just send yourself a notification with your own message.',
      'New reminder: under the place map, an expandable section has a slider (with − / + buttons) for the area place reminders watch (the same for all places, down from 100 m; Android may miss very small areas) and for how long you must stay before an "I enter" reminder fires (5 min by default, or off).',
      'Cues: a cog button in the header opens Settings.',
      'New reminder: the message box scrolls above the keyboard instead of being hidden by it.',
      'Sunlight: tap a day in Past week to see its route on the map and its timeline.',
      'Needs: the Refill list now has a search box (shown once there are a few refills) to filter by name.',
      'Patch notes: a button at the end of Settings opens this list.',
      'Sunlight: the sheet is reorganised into Now, Today, Past week and Settings. Settings are one line each and open in place.',
      "Sunlight: Precise tracking is now the Outside Mode button, next to Pause and I'm outside. Turn it on while you move between places.",
      'Sunlight: Today is a timeline of your places, sessions and pauses, and each session shows its lux·min.',
      "Sunlight: the map draws today's route (solid where it counted as outside). Outside Mode records a detailed route.",
      'Sunlight: "Pause within" is labelled as measured from each place\'s centre (it always was).',
      'Sunlight: pause tracking manually for 30 min, 1 h, 2 h or the rest of today. The status and the live notification show the pause.',
      'Sunlight: edit the start, end and lux of Today sessions, and see the light that reaches your eyes.',
      'Sunlight: a tracking log in the sheet lists place arrivals, departures and GPS checks, so lost sessions can be debugged.',
      'Sunlight: fewer false sessions. Rapid bursts of place events and GPS wobble at home are ignored, and trips between far places are inferred.',
      'Tasks: a place task now needs you to stay there (5 min by default) before it ticks off.',
    ],
  },
  {
    date: '2026-11-14',
    items: [
      'Sunlight: precise background tracking toggle and a setting for how much light reaches your eyes.',
      'Sunlight: add manual sessions, delete misfires from Today, and Calibrate now only applies from here on.',
      'Needs: pickers and sheets open full screen with a back button.',
      'Needs charts: lines slope straight to a manual update instead of dropping vertically.',
      'Icon picker: full screen so the search box stays above the keyboard, and you can search emoji by typing or pasting the emoji itself.',
      'Image search: Back goes back through the browser before closing.',
      'Dialogs with a text box move to the top of the screen only while the keyboard is showing.',
      'Daily screen: the Cardio and Sunlight cards are gone (both live in Needs).',
      'Metadata: a custom rate basis instead of a fixed per 100.',
    ],
  },
  {
    date: '2026-11-13',
    items: [
      'Settings: Check for update button that downloads the update and restarts into it.',
      'Sunlight: a live ongoing notification counts up while you are outside.',
      'Sunlight: lux is blended hour by hour and can be calibrated against a lux meter.',
      'Needs: sleep refills show on the Energy chart as a rise across the night.',
    ],
  },
  {
    date: '2026-11-12',
    items: [
      'Needs: top up a need without logging a behavior.',
      'Needs: Active Zone Minutes moved into the Needs panel.',
      'Needs: a Sunlight bar counts time outside between sunrise and sunset, with estimated lux and a light dose bar.',
      'Needs: charts refresh right after a check-in or top-up, and draw as solid lines.',
      "Timer: a level ring, today's sessions, and Pause, which logs each segment.",
      'Behavior Log: a smart main button, a split Log | Timer button and a ⋯ menu.',
      'Reminders: Start timer and Later buttons on suggestion notifications, and Open app reminders.',
      'Cues: tap a place to see the logs made there.',
      'Icons: image icons fill their tile, tap the icon on Behavior and Place details to edit it, and the picker has steadier sliders and -/+ buttons.',
      'Settings: app version, native runtime and the running update shown at the bottom.',
    ],
  },
];
