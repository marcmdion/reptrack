# Detraining

A lift that has been quiet for a couple of weeks should not come back at the old working weight. Log offers a lighter start. Marc can take it or leave it.

The cut is off the last real working weight for that exercise, using the local calendar day of the workout (the same date the rest of Log uses). The stored `dateStr` is only a display string, so the day count does not parse it. Bodyweight and cardio are skipped. The first time he logs an exercise, there is nothing to cut.

| Days since last log | Cut |
| --- | --- |
| under 14 | none |
| 14–27 | 10% |
| 28–55 | 20% |
| 56–89 | 30% |
| 90 or more | 40% |

The result is rounded to the equipment's usual increment (2.5kg on the heavy kit, 0.5kg on a barbell or machine, 1kg dumbbells under 10kg). It never goes under the 20kg bar, or under that equipment's minimum, and it never goes up.

Apply writes the suggestion into the next-set pre-fill only. After that the next-set number can be typed, so a load like 32kg is kept even when the plus and minus buttons jump by 2.5kg or 5kg. Dismiss leaves the normal weight. Neither one edits a logged set. The Last → Today line and the PR badge still use real logs.

Once today's weight is under the pre-break weight, the welcome line is replaced by a hint to add about 5–10% next session. That hint stays on later sessions, while the gap since the last log is under 14 days, until he is back at the weight from before the break. A new layoff of 14 days or more is cut from the newest working weight instead.

The bands and the floors live in `src/lib/detraining.js`.
