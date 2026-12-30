# Lessons

One line per entry. Breakages: `- YYYY-MM-DD: <what broke> | <what fixed it>`. Features: casual one-liner saying what shipped and roughly when.

- Dec 2026: removed Graphify (the code map page and its deploy step).
- Dec 2026: removed the Canterbury Half Marathon countdown from the top of Log.
- Dec 2026: removed the Log week strip above the race card. Today's Plan already has the day row.
- Dec 2026: shipped detraining suggestions — after a layoff, Log offers a lighter start weight you can apply or dismiss, and a note to climb back. See [detraining](features/detraining.md).
- Dec 2026: shipped the 12-week Muscle → Strength → Power cycle with deload weeks, block weight scaling, rest presets, explosive Power openers, and core finishers. See [12-week cycle](features/cycle.md).
- 2026-12-08: Rest countdown was forgotten if the phone closed the app mid-rest, and a held weight button could keep stepping after the finger left | Save the rest end time, and keep a single press-and-hold timer that stops on release
- 2026-12-30: After a welcome-back cut, Log only stepped the next-set weight by the equipment jump, so 32kg could not be entered | The next-set number can be typed and is kept as entered
- 2026-12-30: Weight + and − only changed the load on the first tap | clearTimeout was passed as a method and threw on release, so the next tap never stepped
- Dec 2026: shipped the one-handed log pass — sticky rest bar with a green finish (no iOS sound), progress line, week strip, and bigger steppers. See [log UX](features/log-ux.md).
- Dec 2026: shipped a reliability and gym-floor pass — body weight by local day, undo before the snapshot, rest across tabs, Insights dates and a week line, bigger tap targets, stronger contrast, and solid-only icons.
- Dec 2026: shipped a second gym-floor pass — first set circles on screen, skip a lift, History search, Insights body-weight and 4-week line, Mobility Next, and a smaller main JS bundle.
- Dec 2026: shipped a third gym-floor pass — swap a lift for today, one-tap extra logs, rest stops after the last set, Mobility Pause and Previous, and pull-request checks.
- 2026-12-29: Mobility hid the hold-length buttons while a routine ran, so a mid-routine change needed End and a restart | Keep 30/45/60/90 visible and put Prev, Pause, Next, and End on the row below
- 2026-11-27: Rest timer paused podcasts and disabled Siri on iPhone because starting it held a Now Playing audio session (silent unlock buffer plus beeps scheduled for the whole rest; audio-element fallback is playback) | iOS timer never opens an audio session
- 2026-10-29: Rest timer held a multi-minute media track that ducked podcasts for the whole rest | Play a brief end-only alert instead (#35)
- 2026-10-26: Rest timer stalled when the app was backgrounded | Switch to wall-clock endsAt (#29)
- 2026-10-17: Today's Plan stuck on loading while Firestore synced | Stop blocking the plan UI on sync (#23)
- 2026-07-07: Live GitHub Pages site served raw unbuilt index.html | Publish Vite build output to docs/ (#4)
