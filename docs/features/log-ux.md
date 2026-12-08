# One-handed log

Marc logs between sets on his phone, often with a podcast playing. The screen has to be readable at arm's length and must not take the audio session.

The rest countdown sits in a bar above the bottom nav so it stays visible while he scrolls the plan. When the rest ends, the bar turns green and pulses. That flash is the cue on iPhone. The page still does not open an audio context there, and the "Rest complete" notification is silent so iOS does not play its own sound.

A second tap on a set opens the editor instead of quietly lowering the reps. The weight stepper changes the next set only, and it repeats while held. Last time and today are one line (`Last 62.5kg · 10/10/9 → Today 65kg ↑`) so a reason tag cannot contradict the numbers. A PR badge means the set beat his best load or estimated 1RM (`weight × (1 + reps / 30)`), not bodyweight or cardio.

The week strip treats Sunday as rest. A week is complete when the planned sessions are logged, so a quiet Sunday does not break the streak. The Canterbury Half Marathon card is one constant in `src/lib/race.js`.

Logging still uses the same Firestore documents. The local cache is only so a set can be saved if the gym wifi drops; if IndexedDB is unavailable the SDK falls back to memory.

If the phone closes mid-rest, the countdown is still there when Log opens again. The green bar is the finish cue while the app is on screen. The silent notification only fires when Log is in the background. A new deploy is picked up the next time he opens the app and he is not mid-rest.
