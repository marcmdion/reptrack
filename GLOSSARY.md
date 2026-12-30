# RepTrack

Minimalist workout logger for exercises, body weight, and mobility.

## Language

**Personal record (PR)**: a logged set that beats that exercise's best load or its best estimated 1RM. Estimated 1RM is weight × (1 + reps / 30). Bodyweight and cardio do not count. Sets on the first calendar day an exercise is logged are not PRs. A set with no completed reps is not a PR, and it does not count as a prior best.

**Detraining**: time away from a lift. Log counts local days since that lift was last trained. From 14 days it can suggest a lighter next-set weight. Apply only changes that pre-fill. After that the next-set weight can be typed or stepped, including loads that are not on the equipment jump. Dismiss leaves the normal weight. Logged sets are not edited. While today's weight is still under the pre-break weight, Log hints to add about 5–10% next time.

**Cycle week**: `((weekNumber - 1) % 12) + 1`. Weeks 1–3 are Muscle, 5–7 Strength, 9–11 Power, and 4, 8, 12 are Deload. The Today's Plan badge shows the block and this cycle week.

**Deload week**: a planned lighter week. Lifts drop to 2 sets at about 10% under the current working weight, explosive openers stay off, and cardio is an easy Incline Walk. Those sessions do not count as stalled misses and do not become the working-weight baseline for the next block.

**Block scaling**: the first session of a heavier rep range with no log yet at that range. 6-rep sets start about 10% above the last lighter working weight, 5-rep sets about 15%, and Deadlift 3-rep sets about 20%, rounded to the equipment step.
