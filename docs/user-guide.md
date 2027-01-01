# Kelani User Guide

Kelani helps you plan Squat, Bench Press and Deadlift workouts and track strength progress. See the [project overview and downloads](../README.md).

## Installation and Backups

Install Kelani from [Google Play](https://play.google.com/store/apps/details?id=com.kelani.sbdtracker&referrer=utm_source%3Dgithub_guide%26utm_medium%3Dreferral%26utm_campaign%3Dkelani_android) on Android 7.0 or later. The official package is `com.kelani.sbdtracker`; [verify the download and publisher](../VERIFY.md).

On a new device, choose **Get started** to train offline. Enter a first name or nickname, or choose **Skip**. On the starting strength screen, tap **Unsure About Your Starting Weight?** to see how Kelani estimates your one-rep max (e1RM) from a set. For a new lift, you can enter a light set, for example with an empty bar. Kelani keeps the weight and reps you entered and uses the estimated maximum for planning. Enter your starting strength, choose a training route and review the plan. **Start training** opens the dashboard.

To restore an existing profile, choose **Import backup** on the welcome screen or, where available, **Sign in** with your Kelani Account. An existing local profile opens directly without repeating setup.

Moving from Windows or Ubuntu to Android? Export a JSON backup from your desktop app, then choose **Import backup** on the Android welcome screen. Importing replaces any training data already on the destination device.

Export an independent JSON backup before updating. Existing 2.x users can update a compatible installation normally. Do not uninstall the app to bypass an installation error. On Play installations, Kelani checks Google Play automatically at each app launch as soon as your profile loads, regardless of the starting tab. The reminder waits until your workout is finished and other panels are closed. When you return to the app, Kelani checks again if the last check found no update at least five minutes ago. If the check fails, Kelani tries again after five minutes or when connectivity returns. Choose **Update** to open Google Play or **Later** to postpone automatic checks for 24 hours. Closing the notice only dismisses it for this session. Manual checks do not extend the delay. In **About & Updates**, turn automatic checks on or off for this device or choose **Check now**. Play installations never check GitHub for APKs. For existing direct installations, use your original update channel. Optional GitHub update checks are disabled by default. Kelani never installs updates itself. If the installation source cannot be determined, it offers Google Play rather than falling back to an APK. During the Play test, pause Obtainium or other APK updates for Kelani so they do not replace the Play-delivered version.

Kelani 1.x and 2.x have different Android identities and can coexist. To migrate, export a JSON backup from 1.x, import it into 2.x and verify your data before removing the older app.

## Smart Training

Enter your body weight (at least 1 kg or 2.3 lb). Switching between kg and lb during setup converts the displayed weights without rounding the original values used for your plan. For an unfamiliar lift, try a light test set with a weight you can control. Enter the weight and the number of reps you completed. A planned work set that would round to zero uses the smallest selected training increment (2.5 kg by default, or 0.5 kg). This starting load does not count as a record.

### Athlete Levels

Smart Training uses your lifetime **eStrength Max** (total estimated 1RM divided by bodyweight), with the same thresholds for everyone:

| Level | eStrength Max |
|---|---|
| Beginner | Below 3× |
| Intermediate | From 3× to below 6× |
| Advanced | From 6× to below 9× |
| Elite | 9× to below 12× |
| Superhuman | 12× or higher |

These are practical relative-strength bands with equally spaced thresholds. They do not contain equal numbers of lifters, measure training experience or prove an optimal training frequency. They are not exact quartiles of the observed minimum-to-maximum range. Competition totals are measured results, whereas eStrength includes estimates.

Your level uses lifetime eStrength Max. Protection against a precision correction lowering an already attained level under these bands is saved with your records and backups. No strength record is inflated, and completed or started workouts are preserved. Future prescriptions use the resulting level.

### Training Calendar

In Smart Training, open **Program** and tap a date in the seven-day strip around today, or tap the month on the left to open the full training calendar. In the week strip, a green dot marks a completed workout, an orange dot a planned workout and a blue dash a rest day. The full calendar uses a check mark for completed workouts. Select a day to open the workout. If several sessions share a date, choose one from the list. Future workouts open as previews. This calendar works without Android calendar access.

**What if I miss a day?** Open Dashboard to see the next unfinished workout or rest day. A new calendar week does not reset your cycle. If you have not completed a session today, the next day in your plan is scheduled for today. Later dates move with it.

If you recorded a rest day late, open the completed rest day and tap **Correct Rest Day**. Choose **Yesterday**, **Today** or **Other date**, then **Save**. The calendar updates without reopening the rest day. Multiple sessions can share a date.

New users start with Smart Training. Choose **Training days per week** during setup or in the training focus settings. The default follows your level and route. A lower setting limits training sessions, including meet day, in any seven consecutive days of the plan. Kelani adds rest days and keeps the sessions in order. The cycle takes longer. A workout already underway stays in place. Select the route’s default again to remove the extra limit.

With meet day enabled, the default calendar depends on the athlete level:

| Route | Beginner | Intermediate, Advanced, Elite and Superhuman |
|---|---|---|
| Build strength | W1–W21 | W1–W21 |
| Taper | W22–W27 | W22–W26 |
| SBD Meet Day | W28 | W27 |
| Planned post-meet recovery | W29 | W28 |

On the Balanced and Practical routes at the default frequency with meet day off and standard feedback, the fourth training period covers W22–W28 at every level. The final scheduled day completes the cycle.

With Equal Frequency and the default schedule, Balanced SBD and Practical SBD schedule each lift twice per normal seven-day week for Beginner, three times for Intermediate, four for Advanced, five for Elite and six for Superhuman. At Elite, deadlift can appear on three consecutive days. A fourth consecutive deadlift day and back-to-back heavy deadlift days are blocked in adaptive planning. On the balanced Elite route, day three is a light squat-only session. Existing explicit Squat Priority selections carry over. Feedback can adjust the calendar as described below.

On the Balanced and Practical Beginner routes, if rising percentages round to the same weight for three comparable five-rep top sets, Kelani can prescribe six reps on the third. The first two must be completed as planned in the same cycle, with positive or normal feedback and no intervening setbacks. Heavy singles and taper sessions stay unchanged.

Existing cycles keep their completed workouts and their numbering. Work already started keeps its saved prescription and set progress. The remaining plan adopts the new rhythm, so a cycle already underway can finish later than a new cycle. No history or PRs are reset.

The Program screen shows the route ahead. Future loads use your currently established e1RM, not assumed strength gains from workouts you have not completed. Completed workouts show recorded work-set results on the right instead of the plan: green ✓ for successful sets and red ✕ for missed sets, grouped by repetitions, weight and recorded percentage. Warm-ups are omitted, as in the planning preview. A question mark means an older record has no saved outcome for that set. Your precise best e1RM determines the prescribed weights and is updated after each completed workout when successful sets improve it. Future workouts open in view-only mode; choosing **Workout** in the navigation returns to your current session.

**Too easy** only removes the next scheduled day if it is a rest day and removing it keeps the training streak at six days or fewer. **Optimal** leaves the calendar unchanged. **Too hard** inserts one rest day if a workout is next. If a rest day is already next, it stays as scheduled. The Workout screen briefly explains extra recovery or an adjusted workout when relevant. Meet planning and strength progress are available on the Dashboard. Use **Adjust load** beside **Complete workout** until the last main lift is finished. Choose **Normal**, −10%, −20% or −30% per lift. Every percentage uses the original equipment-limited plan, rounded to your weight increment. Changing from −10% to −20% after your top set applies 80% of the original back-off weight. Logged sets stay unchanged. Remaining warm-ups are recalculated where needed. Choose **This workout only** or **Until I reset it** for the lifts shown. Before you start, your choice becomes the planned load. A further reduction during training counts as **Too hard** when you log the lighter work.

Choose **Edit** on the active warm-up, work set or weighted accessory to change weight and reps together. Choose **Save**, then tap the circle to log the set. **Restore** resets both values before logging. For grouped back-offs and accessories, a weight change applies to the remaining sets, while a rep change affects only the active set. Meet attempts remain singles.

Kelani compares logged preparation, warm-ups, work sets, accessories and cooldown with their original targets. It checks weight, set count, reps and seconds separately. A reduction or missed work set or accessory indicates **Too hard**. An increase indicates **Too easy**. If both signals occur, or neither does, you choose how the workout felt. For example, changing Dead bug from two sets of eight per side to one set of sixteen reduces sets and increases reps, so Kelani asks you. Equipment limits set the starting weight and reps for these comparisons.

Smart training percentages use your precise best e1RM across all cycles, never less than your demonstrated 1RM. Failed or skipped sets cannot improve it. Only prescribed barbell weights are rounded, not stored strength estimates. A higher estimate can therefore increase later training weights in the same cycle.

Automatic Smart meet attempts target **90%, 95% and 100% of e1RM**. The third attempt is rounded first using your automatic rounding setting (0.5 or 2.5 kg); the second and opener are then rounded with at least one chosen increment between attempts. With 2.5 kg rounding, an e1RM of 32.5 kg gives 27.5, 30 and 32.5 kg. Three positive attempts require at least three chosen increments for unusually small estimates. Custom attempts remain available. Estimated strength does not guarantee that a meet attempt will succeed.

Future and untouched workouts adopt updated estimates. Started workouts, started meets and completed snapshots retain their saved weights and outcomes. Attempts stop updating once the meet has started, including when a successful attempt improves your records. Custom attempts are preserved, subject to the existing strictly increasing attempt rule.

Classic retains its existing real-1RM programming and 90%, 97.5%, 102.5% meet defaults. Existing Classic users can continue their fixed programs or switch permanently to Smart using their existing history. Classic remains in maintenance mode.

### Progressive SBD Route

Choose **Progressive SBD Route** during setup or under **Settings → Training route** to bench on every training day. This route has its own set and rep scheme, so the Powerlifting and Powerbuilding selector is hidden. Your current cycle, level and records carry over. If a block has already started, finish it first. The plan refreshes at the next block boundary. During the closing period, taper or meet, the new choice waits until the next cycle. An open workout with edits, notes or checked sets keeps its plan. Use the same app version on synced devices. Sharing unfinished workouts is a separate setting.

| Level | Squat | Bench | Deadlift |
| --- | ---: | ---: | ---: |
| Beginner | 2 | 3 | 2 |
| Intermediate | 3 | 4 | 2 |
| Advanced | 3 | 5 | 2 |
| Elite | 4 | 5 | 3 |
| Superhuman | 5 | 6 | 4 |

Counts are training sessions per standard block. Superhuman schedules three training days and one rest day twice per block. The other levels use seven days. Reduced availability or additional recovery can extend a block. Easy feedback keeps the planned rest days.

Squat Priority transfers one supplementary deadlift session to squat. Deadlift Priority does the reverse. Bench Priority adds a bench volume set and removes one deadlift backoff. Each lift keeps its main session.

The main top sets target five reps at 86%, three at 92.5% and two at 97.5% of the estimated max at entry. Loads follow your available increments. A missed or skipped set in the main session, or a hard workout rating, holds the affected lift at its current stage. The preview assumes successful sessions. Without a meet, a fourth block repeats the second block’s target. With a meet, the regular taper follows the third block. Records still depend on completed lifts.

Supplementary sets follow the same stage as the main session for that lift. Each pair below gives the top set and backoff percentages of the starting e1RM.

| Session | Block 1 | Block 2 | Block 3 |
| --- | --- | --- | --- |
| Volume, five reps | 80% / 75% | 82.5% / 77.5% | 85% / 80% |
| Technique, three or four reps | 77.5% / 72.5% | 80% / 75% | 82.5% / 77.5% |

From Intermediate onward, one supplementary deadlift session uses a set of four and two backoffs of four when that session remains in the schedule. The other technique sessions use one triple and one backoff triple. No extra training day is added.

### Powerlifting and Powerbuilding on Balanced and Practical SBD

Changes in **Settings → Training route** are saved immediately. Close the panel with **×** when finished.

Choose **Lift Priority** during setup or in **Settings → Training route**. From Beginner through Elite, Squat or Bench Priority transfers one deadlift session per normal block to that lift. Deadlift Priority transfers one squat session to deadlift. Select Equal Frequency to restore the usual distribution. Superhuman keeps six sessions per lift.

The priority lift gains the next level’s additional session. For example, a Beginner with Squat Priority keeps the single and five-rep squat top sets and adds a triple. Bench stays at two sessions and deadlift keeps only the five-rep top set. At Elite, the sixth session is volume work for Powerlifting and includes a six-rep top set for Powerbuilding. The preview estimates the length of a fresh block in days, including scheduled rest days and your weekly training limit. Extra recovery can extend the block. The taper has its own schedule. Completed and started workouts stay intact.

Choose a **Training approach** during onboarding or in **Settings → Training route**. Powerlifting is the default, including for existing installations. Both approaches work with Balanced and Practical SBD and all their lift priorities. Progressive SBD uses its own prescriptions. The route determines session placement; the approach determines regular training prescriptions. Powerbuilding preserves each lift's frequency and assigns session types from the heaviest exposure to the lightest, using calendar order within the same intensity role.

Regular training targets are percentages of e1RM, in phase 1 / 2 / 3 order.

| Reps per set | Powerlifting top set | Powerlifting volume | Powerbuilding top set | Powerbuilding volume |
| ---: | --- | --- | --- | --- |
| 1 | 92.5 / 95 / 100% | — | 92.5 / 95 / 100% | — |
| 2 | 90 / 92.5 / 95% | — | 90 / 92.5 / 95% | 90 / 87.5 / 85% |
| 3 | 87.5 / 90 / 92.5% | 87.5 / 85 / 82.5% | 87.5 / 90 / 92.5% | 87.5 / 85 / 82.5% |
| 4 | 85 / 87.5 / 90% | 85 / 82.5 / 80% | 85 / 87.5 / 90% | 85 / 82.5 / 80% |
| 5 | 82.5 / 85 / 87.5% | 82.5 / 80 / 77.5% | 82.5 / 85 / 87.5% | 82.5 / 80 / 77.5% |
| 6 | — | — | 80 / 82.5 / 85% | 80 / 77.5 / 75% |
| 8 | — | — | — | 75 / 72.5 / 70% |

Both approaches start with singles and fives. Intermediate adds triples. Advanced adds fours in Powerbuilding and doubles in Powerlifting. Elite adds the remaining doubles or fours. Superhuman adds sixes in Powerbuilding and a light work-only session in Powerlifting. Lower-rep top sets go on the heavier sessions. In Powerbuilding, top sets of 1 through 6 reps allow up to 1×2, 1×3, 2×4, 2×5, 3×6 and 3×8 backoffs respectively. Read the volume percentage from the row for the reps per backoff set. Log or explicitly skip every backoff before finishing. Percentages use the established e1RM; rounding and equipment limits still apply. Limits can increase repetitions above these base prescriptions. Higher-repetition top sets receive the same top-set rest policy and successful-history handling as other top sets.

The existing taper, fourth-period transition and meet-attempt rules remain shared. Powerbuilding changes training volume substantially, especially at higher frequencies; the name does not promise superior strength or muscle growth. Switching approaches preserves started sessions and completed history; untouched sessions and future cycles use the new choice. The preference is stored locally and included in backups.

### Optional Meet Day

**Include meet day and taper week** starts unchecked during onboarding. Select it to taper before a meet. Existing profiles keep their saved choice, and older profiles without this setting keep their meet. Choose it during onboarding or change it in **Settings → Workout setup → Adjust**. With meet day off, a fourth training period follows the usual lift order and rest days for your route. This transition period repeats the second period’s sets, reps and percentages for both top sets and backoffs.  After the final scheduled day, the cycle review shows your successful lifts, improvements over previous bests and progress since starting. Choose **Share my cycle** to preview a card. The next cycle starts when you leave this screen.

Started sessions and completed history are preserved. Program and Calendar show the transition period and Dashboard hides Route to Meet. The preference is saved locally and included in backups.

### Equipment Weight Limits

Use the back arrow to apply valid limits and return to Weights.

Open **Settings → Weights → Weight Limits** to enter an optional maximum for squat, bench and deadlift, including the barbell. Empty fields mean no limit. You can also enter a total bench capacity including body weight. Kelani subtracts the latest saved body weight and uses the lower of this result and the bench weight limit. Limits are disabled by default and included in backups.

An arrow next to the orange weight label indicates that the load changed. Open the plate calculator for that set to see whether the weight limit was applied. From there, you can use the original prescribed weight for only that set or reapply its limit later; limits remain active for all other sets. Clear the lift limits in Settings to turn them off generally. When a weight limit reduces the top set, Kelani keeps automatic back-offs at least one selected weight increment lighter where the bar allows it. Smart warm-ups and work sets show the loaded weight as a percentage of the training max for that lift, to one decimal place. Unadjusted taper targets retain the prescribed percentage. If a capped top set gains repetitions, subsequent backoffs with fewer reps use at least that many. Their load is calculated from each backoff’s original weight and repetitions, then rounded to the selected increment. Kelani rounds the available load downward to the selected increment and increases repetitions individually, up to 12 reps for automatic compensation. If the calculation calls for more, the workout warns that the available load is insufficient. This limit does not restrict recorded repetitions. The Epley load/repetition relationship approximates the prescribed effort; lighter repetitions do not reproduce heavy-load specificity, and estimates become less reliable at high repetitions. When the first work set changes, Kelani recalculates the remaining warm-up weights and repetitions from the adjusted set. Equipment limits preserve the prescribed number of Smart route backoffs. Manual weight adjustments remain available in 0.5 kg steps within the physical limit. Completed sets and history are preserved; newly lowered limits also apply to remaining sets of a started workout. Records use the weight and repetitions actually performed.

When you combine a weight limit with **Adjust load**, Kelani first calculates the weight and reps for your equipment. It then applies your chosen reduction to that weight without adding more reps. For example, if the limit gives you 125 kg for 12 reps, a 20% reduction gives you 100 kg for 12 reps. Choosing **Normal** restores the limited plan. Turning off the limit for one set keeps your selected reduction in effect. Logged sets stay unchanged.

Meet days, including attempts and warm-ups, are exempt. If a total bench capacity has no saved body weight or leaves less than the 20 kg barbell, Kelani blocks the affected training sets until the settings or body weight are corrected. The app uses your entered capacities; it does not certify equipment.

### Starting a New Cycle Early

In **Settings → New cycle → Start**, you can leave the current cycle and begin Workout 1 of the next cycle without doing the planned meet. Confirmation is required. Any unfinished progress in the current workout is discarded; remaining workouts are not recorded as failed, and no meet results or cycle-completion result are created. Your completed history, PRs, body data and settings stay saved. The Meet Planner and meet checklist reset for the new cycle. After a break, the existing lighter return-workout option remains available; starting a new cycle does not itself lower your training weights.

To reset the app completely instead, open **Settings → Data & backups → Manage → Delete all data**. This requires a separate confirmation and removes local training data. Export a backup first if you want to keep it.

## Automatic Backup History

In **Settings → Data & backups → Manage → Backup History**, choose **Latest backup only**, **7 days**, **30 days** (default), or **90 days**. The latest automatic backup is still updated after completed workouts and relevant body-data changes. Android and desktop also keep at most one daily recovery point, updated with the last successful backup that day. Retention uses the device's local calendar days, not the number of workouts. At most 90 daily files are kept, plus the latest backup and one safety copy. Reserved previous copies of the latest backup or safety copy may also remain locally to recover an interrupted file replacement. These are separate from the daily recovery points.

A shorter retention period, including **Latest backup only**, takes effect when a new automatic backup is successfully written and verified. Only Kelani's daily files in its dedicated history folder are cleaned up. Manual exports, the latest backup and the safety copy are never removed by this cleanup. The latest backup remains available after a long training break.

Choose a **Recovery point** to see its date, cycle and workout. Select **Restore** to review the confirmation. Restoring replaces your local history, records, settings and in-progress workout; it does not merge histories. Kelani first writes and verifies a separate **Safety backup before restore** containing your current data. If that fails, restoration stops. That safety copy stays available in Backup History until the next restoration replaces it with a new verified safety copy. The retention preference belongs to this installation and is not changed by importing training data. Calendar events already written outside Kelani are not undone by restoration.

On Android, history is stored below `Kelani SBD Tracker/Automatic Backups/History` in the app's Documents location. Desktop uses `Backups/History` in its own application-data directory. On Android, choose a folder in the system save dialog, for example Downloads. The manual export timestamp updates after Kelani verifies the saved file. Use **Share** after saving if you also want to send a copy. Browsers use manual export and import. Keep an independent export outside the app and device for protection against device loss or storage failure. Files created before this feature cannot provide earlier recovery points that were already overwritten.

## Warm-ups and Work Sets

When the next work set could beat your best weight for the same number of reps, a panel shows the target and your previous best. Close it to continue. Logging the successful set shows the improvement. Tap Share to share the displayed result with the lift, reps, new weight, previous best and gain. Cancel the system share menu to return to the result. If another record is within reach, its preview follows when you close the result. The workout plan stays unchanged.

In Statistics, open the trophy tab and tap a lift in Records to see its best sets by rep count. Switch lifts within the panel. The Total row adds the three 1RMs and the three e1RMs separately. Inside Total, each sum requires a successful set for all three lifts at exactly the same rep count. These best sets can come from different days. A dash means a result is missing.

Share the selected list or all three lifts and totals together. The combined card includes every recorded rep count and omits workout dates, notes and profile details. Tap the share icon beside a set to share your personal best directly. When an earlier record exists, the card shows the improvement over the previous best at the time you first reached this weight.

Open the info icon next to a standard squat, bench or deadlift and select Records. Below 1RM and e1RM, each row shows the heaviest successful work set for that exact rep count. For example, 3 × 100 kg means three reps at 100 kg. Ties show the latest cycle and workout. Warm-ups, failed or skipped sets and exercise variants are excluded.

**How do I review a lift?** In Program, open a completed or upcoming Smart workout. Expand a card to inspect the sets without logging anything. For a standard squat, bench press or deadlift, tap the information icon on the lift card. **Guide** shows the video and technique steps. **Records** shows your current 1RM and e1RM, even when viewing an older workout. **Recent** lists up to five sessions with successful work sets for that lift, newest first. Each line shows sets × reps × weight. Warm-ups, missed sets and skipped sets are excluded.

On the Progressive SBD Route, open **Training Focus** on Dashboard to see which lifts drive progression and which provide extra practice or volume.

Warm-ups prepare for the first work set or opening meet attempt. Automatically planned warm-ups use multiples of 10 kg and only 1, 3 or 5 repetitions. The final warm-up aims for about 85% of that weight and never exceeds 90%. From 40 kg onward, the final warm-up leaves at least 10 kg to the work set. Kelani skips an extra warm-up before sets of four or more repetitions if the 70 kg warm-up already leaves a final jump of at most 25 kg. Before a single, three warm-ups use 5/3/1 repetitions and four use 5/5/3/1, consistently across lifts and loads. Longer ladders distribute sets across the 5/3/1 groups, with extra sets assigned to the earlier groups. Before doubles or triples, two warm-ups use 5/3, three use 5/5/3 and four use 5/5/3/3. Longer ladders distribute sets evenly across the 5/3 groups, assigning any extra set to the group of five. Before sets of four or more reps, warm-ups retain their repetition floor. Recorded warm-ups and completed workouts keep their saved weights and repetitions.

After a Smart training session, the recap shows total volume, successful main work sets out of all main work sets, and new 1RM and e1RM records. Tap a lift to expand its sets and strength details. To revisit a result, open a completed training day in **Program** and tap **View results** at the bottom. The monthly volume in this recap runs through the selected workout. Viewing a result leaves your current workout unchanged.

The progress line along the bottom of the app header stays visible as you scroll and counts steps the same way as the Dashboard, including preparation, warm-ups, work sets, accessories and cooldown. Skipped and failed steps also advance the bar.

In your current Smart workout, tap the history icon beside the exercise name to see up to five previous sessions for the same exercise variation. Only successful work sets count. The icon appears when matching sessions are available.

Before logging the first work set of a lift in your current Smart workout, choose **Add warm-up** on its card. Choose a weight in 10 kg steps from 20 kg up to the equipment limit and below the first work weight. Enter the reps and save. Kelani inserts the extra circle before the next heavier warm-up, leaving logged sets in place. Use **−** to remove the most recently added unfinished warm-up. Restarting clears added warm-ups. They apply only to this workout.

Choose **Add work set** on a lift card, enter the weight and reps, and save. An open circle appears after the planned work sets. Tap it when you finish the set. You can edit, restore or skip it like a regular work set. Use **−** to remove the last unfinished extra work set. Restarting clears added sets. Successful extra sets count toward training volume, records for tracked lifts and future Smart Training prescriptions.

Use the pencil on a Smart workout card to write a note or read the last note for that exercise. Notes save automatically. Open a completed workout in Program to read its notes.

During a Smart workout, tap the heading of another unfinished main lift to work on it first. Switch back at any time to resume at its next open circle. This keeps the planned order, logged results and rest timer intact. Once the selected lift is complete, Kelani returns to the first unfinished lift. Tap the active heading to show or hide its sets. The counter includes every circle on the card, including preparation, warm-ups and work sets. Skipped circles count toward progress and stay red. The next exercise opens automatically. You can collapse the card while the rest timer stays visible above the exercises. After the main lifts, tap an accessory heading to select it. Opening a card does not log a set.

In Smart Powerlifting, a top set is followed by one triple, two sets of four or three sets of five, according to the prescribed backoff reps. Warm-ups and work appear on separate centered rows of up to five circles. Sessions consisting only of work sets retain their existing 3–7-set rule. Started workouts and completed history keep their saved prescriptions.

Powerlifting volume work uses these target percentages:

| Phase | Heavy: 3 reps | Medium: 4 reps | Light: 5 reps |
|---|---|---|---|
| Triple | 87.5% | 85% | 82.5% |
| Double | 85% | 82.5% | 80% |
| Single | 82.5% | 80% | 77.5% |
| Taper | 70% | 65% | 60% |

During the Smart taper, the middle Bench session is omitted while the other lifts in that session remain. The final Bench session has no top single: it contains 3–7 work sets of 3 repetitions at 70% of e1RM, with the count determined by the full five-column grid. The earlier Bench taper session and the percentages for all other work remain unchanged. This applies to every Smart route and level; started and completed workouts retain their saved prescriptions.

On Meet Day, each lift shows its warm-ups and attempts on separate, centered rows. Top sets have their own prescriptions. During a workout you can complete or fail sets, adjust and restore weights, and open the plate calculator. In **Settings → Weights**, choose your display unit and automatic rounding to the nearest **0.5 or 2.5 kg**. The rounding choice applies to suggested training loads, accessories, lighter workouts and automatic meet attempts, independently of the display unit. New profiles default to 2.5 kg for both training and meets. Existing profiles keep their current combination of 0.5 kg training loads and 2.5 kg meet attempts until you choose another setting; the dialog shows this combination. Changing the setting updates untouched prescriptions and preserves started sessions, completed workouts and manual loads. The setting is included in backups. Warm-ups remain fixed, non-editable multiples of 10 kg. Load rounding does not change progression rules. Manually edited work sets, accessories and any meet attempt can use 0.5 kg increments. This does not change automatic attempt percentages or require record attempts. When displaying pounds, the calculator also shows the total in kilograms. Re-entering the displayed pounds for a loadable weight keeps the same plate combination. The plate calculator uses a 20 kg bar and pairs of 25, 20, 15, 10, 5, 2.5, 1.25, 1, 0.5 and 0.25 kg plates, without adding weight for collars. With 2.5 kg rounding it uses standard plates down to 1.25 kg per side; a manually entered load outside that grid still includes the micros needed for its exact weight. It is a loading guide: adapt the suggested load to the equipment available to you. It shows when the requested load cannot be made with this set. Leaving optional preparation, accessories or cooldown work unchecked does not count as a failed set.

During training, log the active circle before moving on. You can still correct a logged set. For a warm-up, choose Edit to change weight or reps. Restore resets both values. Tap again to reduce reps, or use × to skip. Tap zero to reopen the warm-up. Skipping a warm-up is neutral. Logging a changed warm-up counts toward feedback.

In Smart Training, once the main lifts are complete, you can do accessories in any order. Tap the next open circle of any accessory to log it, or tap its name to move the controls there without logging a set. Sets within each exercise stay in order.

Tap a top set, work set, backoff or rep-based accessory circle to record all planned reps. Each additional tap records one fewer rep. For bodyweight exercises such as Dead bug, tapping twice on a set of eight logs seven per side. Other sets and future targets stay unchanged. The text above the circle turns orange when you adjust the weight or reps, or when a weight limit changes the set. Arrows show the direction of weight changes. If you log fewer reps than planned, the orange circle shows the completed reps in black with a down arrow. A set with at least one completed rep remains successful, and records use the reps performed. Zero marks the set as failed. Tap once more to reset it to the planned reps. Use × to mark a missed or skipped set directly, including timed accessories. Missed or skipped work sets and accessories indicate Too hard. Automatic equipment limits count as planned. Preparation and cooldown remain optional. Meet attempts retain their own controls.

## Rest Timer

During a Smart workout, the rest timer stays above the progress bar while you scroll. Use −10 s or +10 s to adjust your rest. Tap the countdown to pause the rest timer and cancel its reminder. Tap **Resume** to continue from the remaining time and reschedule the reminder. Paused timers stay paused when you reopen the app. Tap **Skip rest** to stop a running or paused timer and cancel its reminder without logging the next set.

Tap **−10 s** or **+10 s** beside the countdown to adjust just this break. The reminder moves with the timer. With 10 seconds or less left, you can only add time. Your next break uses your usual settings.

In Settings, **Rest Timer** lets you override each recovery interval independently, from 30 seconds to 15 minutes. Each selector shows its duration in minutes and seconds. Defaults are 5:00 after the final warm-up, a top set or a failed work set, 3:00 after ordinary work, 1:30 after accessory work and 8:00 for meet attempts. No timer starts between warm-ups. Meet or attempt rest takes priority. Changes apply to the next timer and are included in profile sync.

On each Android device, open **Settings → Rest Timer**. Under **Sound output**, tap **Alarm** or **Media** above the rest durations. **Alarm** (default) uses alarm volume and may sound through the phone speaker even with headphones connected. **Media** requests the same output and volume as music. Android determines the actual route. If headphones disconnect, sound may switch to the speaker. Check media volume and use the test alert with your headphones connected. The test and workout alerts use the same selection, including timers already running.

The timer provides sound and Android notifications. After the final warm-up before a top single, double or triple, including Classic heavy singles, the default gives five minutes of rest. Default meet-day rest is eight minutes. On Android, the ready-for-next-set message remains visible when you return after the timer finishes.

## Workout Setup and Progress

After setup, your first Smart workout shows tips for logging a set, adjusting the rest timer and finishing the workout. Tap the × button (**Skip tips**) to hide the remaining tips on this device.

Closing Body Data or Workout Setup with the X saves your changes. Opening Body Data without entering a value does not record a measurement.

In Smart Training, open **Workout setup → Lift combinations** to arrange all accessories for a training day together. Choose a pair or all three lifts. Use the handles or arrows to set the order. The order applies to that combination in either sequence. Shared exercises appear once per section. If targets differ, select the lift whose settings you want to use. The default is the first scheduled lift. Go back and save. This keeps individual training days unchanged.

In Smart Training, you can also open **Workout setup** at the bottom of your current training session. Both entry points save the same preferences. Changes apply to remaining preparation, accessories and cooldown today and to future workouts. For example, after completing Cat-camel, you can change Bird dog from two sets of five to one set of ten per side. Logged exercises and completed, failed or skipped accessory sets keep their original targets. The set count includes sets already logged. Removing a partially completed accessory removes only its remaining sets today. Your main lifts and their loads stay in place.

In Smart Training, open **Settings → Workout setup → Presets**. Core Stability sets up preparation and accessories for squat and deadlift, keeps your bench selections and adds walking and belly breathing after training. Upper-back friendly replaces preparation and accessories for all three lifts. It combines five shoulder and upper-back movements, lift-specific accessories and a cooldown with a rhomboid stretch and two minutes of massage. Full Back combines cat-camel and bird dog with upper back rolls and wall presses. It pairs side planks with modified curl-ups on squat days, rows on bench days and dead bugs on deadlift days. Finish with a rhomboid stretch and belly breathing. Standard restores the default exercise choices. Choose **Edit exercises**, select a group and scroll the alphabetical list. Use **Selected** to see your training order for that group. Drag the six dots or use the arrows, then go back and save. Clear any search before moving exercises. The library stays alphabetical. When lifts share a preparation exercise, its open circle follows the selected lift if it also uses that exercise. Completed circles stay where you logged them. Logged sets stay with their exercise. Short searches match the displayed names. From three characters, matching English names and alternate spellings appear below the local name. Clear the search to see the whole group. Selections stay checked when you change the search. Extra lift variations are accessories and keep separate results from your main lifts. Check the starting load before your first set. Adjust sets, reps or seconds, then choose **Back** and **Save**. Cooldown applies to the whole session. Each lift shows its preparation just before its warm-ups. A preparation exercise shared by multiple lifts appears only before the first lift that uses it. Tap the information icon for instructions. Tap a timed circle to start. Choose **Start next** to advance to the next side or set, or **Finish** to complete the entire exercise immediately, even while the timer is running. Cancel leaves the exercise unlogged. For preparation, bodyweight accessories and cooldown, choose **Skip** to skip the active exercise or accessory set. Tap a skipped circle to reopen it. Completed timed sets, preparation and cooldown can also be undone with one tap. Skipping preparation or cooldown is neutral. Changes to completed exercises count toward the workout rating.

For the active preparation exercise or bodyweight accessory, **Edit** opens its sets and reps or seconds directly. For example, change Dead bug from two sets of eight per side to one set of sixteen per side before logging the first set. For timed accessories, enter the seconds per set. Logged sets keep their original reps or duration. **Restore** returns that exercise to its values before the first change in this workout. Both actions update the same exercise for that lift in future workouts. **Skip** only applies to the current workout.

After logging progress, choose **Options** → **Restart workout**. If the workout has no **Options** button, use **Restart** at the bottom of the workout. **Cancel** keeps your progress. Confirming stops the rest timer, clears logged exercises and resets manual set edits for this workout. The selected load reductions and equipment limits remain in place. Earlier workouts are unchanged.

In **Settings → Workout setup**, choose whether to include meet day, whether preparation and accessories are enabled, which exercises belong to each lift, and their sets and reps. Kelani places the selected exercises into relevant workouts and chooses their training intensity. Meet Day contains only the competition lifts.

Statistics track 1RM, estimated 1RM, SBD totals, Strength, eStrength and body measurements. Completed cycles include a results review, progress since the start and a chart of the best recorded 1RM total. You can share a cycle-results card from the review. Navigating to another screen continues into the next cycle automatically. Program retains the completed earlier cycles and adds the next cycle to the same timeline.

### Replace a Lift for One Workout

In a regular Smart workout, tap the pencil next to a standard lift and choose **Replace for this workout**. Choose a variation before logging or skipping a warm-up or work set for that lift. You can restore the original exercise from the same menu until then. Other lifts and later workouts keep their planned exercises.

Enter a weight for each set the first time. After a successful work set in a completed workout, Kelani can suggest weights using that variation’s own estimated maximum and the planned percentages. Review the rounded weights before applying them. Add warm-ups for the variation separately. Its results stay separate from your squat, bench press and deadlift records. Use updated versions of Kelani on both devices when syncing an open workout with a replacement.

### Share a Planned Workout

In **Program**, open a Smart training day. Below the exercises, tap **Share** for the current workout or **Share workout plan** for a future workout. The current workout shows a preview. On Android, a future workout opens the system share menu directly. The card includes the scheduled date, work sets and accessories. The card reflects the plan at that moment. It excludes warm-ups, cooldowns and private notes. Sharing does not start or complete a workout.

### Workout and Monthly Volume

After Smart Training, find the volume table in the results. To reopen it, select a completed workout in **Program** and tap **View results**. The table shows the weight lifted in this workout and in its calendar month, including this workout. Kelani counts completed reps × recorded weight for each successful work set. The lifts row includes replacement exercises. Weighted accessories appear separately. For weights recorded per side, both sides count. The total combines both rows. Warm-ups, missed or skipped sets, timed and bodyweight exercises, and meet attempts are excluded. In Smart Training, **Share workout** sends a card directly to the system share menu with successful work sets, recorded accessories, lift results, stars for new 1RM and e1RM records, and the volume breakdown for the workout and month. The Smart Training card includes the recorded workout date when available. In Classic Training, **Share training volume** omits the date. Neither card includes notes. Correcting a saved workout updates the figures the next time Kelani calculates the monthly total.

### Correct a Completed Workout

In **Program**, open a completed Smart training day and select **Correct Workout**. Choose **Today**, **Yesterday** or **Other date** to correct the date for all lifts in that workout. Several workouts can share a date. If the date changes your current or longest training streak, you’ll see the affected week counts before saving. The result screen and the shared workout image show the recorded date. Tap **Save** to apply your changes. You can also edit the weight or reps of a successful main lift work set, or update your exercise notes. Warm-ups, failed or skipped sets, accessory loads and meet attempts cannot be changed here.

Choose **Save** to update your history. Kelani recalculates affected records and uses the corrected results for upcoming training. A workout you have already started keeps its sets. For both workouts and rest days, **Save** becomes available after a change. Closing with **×**, Escape, Android Back or a tap outside the panel discards unsaved edits.

With profile sync enabled, corrections to completed workouts sync with your history. If two devices change the same workout independently, review both versions and choose which to keep.

### Training Achievements

Open the trophy in **Statistics** to see your completed workouts, consecutive training weeks, longest streak and lift records. Each completed training session with at least one performed work set counts once across all cycles, even if you trained multiple lifts. Rest days, meets and warm-ups alone do not count.

A week runs from Monday through Sunday. Your streak continues while you still have time to train this week. A full week without training resets the current streak. A missed week leaves your earned medals and longest streak intact. Correcting a workout date recalculates both streaks and weekly medals from your updated history. Moving a session across a Monday boundary can therefore unlock or remove a weekly medal. Changing a rest day’s date has no effect on streaks. Tap an earned medal to preview its individual card. Use **View all** to reach earlier medals. The card shows the milestone without your name, workout date or other records. Choose **Share** to share or download it. Sessions without a recorded date count toward workouts only.

Choose **Training Streak** to preview a card with your workout count and both streaks. It excludes your lift records, dates and notes.

Workout results and shared recaps include rep records alongside 1RM and estimated 1RM records. Beating your previous best for the same number of reps counts once per lift and rep count, using your heaviest successful set. Later workouts do not overwrite earlier celebrations.

**Share** in a new rep record celebration sends the displayed card to the system share menu. Browsers without image sharing download the same card as a PNG. **Share milestone**, **Share my cycle** and **Share meet results** also share directly. If your browser cannot share image files, it downloads a PNG.

In **Statistics → Achievements**, the share icon beside a rep record shares it directly. Improved records include the previous best and the increase. **Share list** shares the selected lift or total. **Share all lifts** shares the combined table directly. Cancel to stay in Kelani.

### Training Volume and Periods

In **Statistics → Lifts**, choose **Volume** to see each lift per workout. Kelani adds up the weight multiplied by the repetitions actually completed for each successful work set, including extra work sets. For example, 5 reps at 100 kg and 3 at 110 kg give 830 kg. Warm-ups, accessories, meet attempts, failed and skipped sets are excluded. Workouts without recorded work sets have no volume point.

Choose one, three or six months or all time. This filters points across tabs while preserving records earned earlier. Undated entries appear only in the all-time view. Tap the info icon next to the period selector for an explanation of the selected charts.

### Strength Records and Precision

In the lift and SBD total charts, the light line shows your recorded 1RM and the colored line shows your e1RM. The shaded area between them shows how far apart they are.

- **1RM** is the heaviest demonstrated successful work-set weight. Completing several repetitions also proves that the same weight can be lifted once. It need not be a maximal single.
- **e1RM** is an estimate calculated from successful weight and repetitions. For more than one repetition, Kelani uses `weight × (1 + reps / 30)`; a single uses its actual weight.
- **Strength** is the sum of the three recorded 1RMs divided by bodyweight. **eStrength** uses the three estimated maxima instead. Their **Max** values preserve the highest historical ratios, pairing strength with the bodyweight recorded at that time.

Calculated estimates, totals, ratios, gains and unit conversions retain their numeric precision in storage and calculations. Only prescribed training weights and meet attempts are rounded to loadable increments. Screens may abbreviate decimal places for readability without changing the stored value.

Older backups may contain estimates rounded to 2.5 kg and ratios rounded to two decimal places. When the original successful sets and bodyweight evidence are available, Kelani reconstructs those derived values on load and saves the corrected values in subsequent backups. Explicit seed/manual values and records whose original evidence is unavailable are not guessed. Your established level is protected, even if correcting an old estimate lowers a ratio. Recorded sets, outcomes, dates, settings, manual attempts and started workouts are preserved.

## Optional Profile Sync

On installations that offer **Kelani Account**, you can keep using Kelani locally or enable profile sync in Settings. Where registration is open, choose **Create account** and enter the code from your email. Sign in with the same account on each device and choose **Sync your profile** to transfer completed workouts, weigh-ins, records, your app language, training preferences and update preferences. With sync enabled and signed in, the profile furthest ahead uploads automatically. Kelani compares the cycle first and then the last completed workout within that cycle. Signed-in devices automatically receive newer profiles while Kelani is open. The Sync button appears in the header once sync is enabled and an account is linked on this device. It opens your account even while offline or signed out. A gray button means sync is unconfirmed. A red button reports a sync error. A green check confirms that this device synced with your Kelani account. Another device may still have changes waiting to upload. Open **Sync** to check the last confirmed cycle and workout when available. You can close the account window during a sync check and keep using Kelani. A weigh-in from an offline device appears on other devices after that device uploads it and they check the account again. Weigh-ins on different dates are kept even when the devices are on different workouts. If both devices logged different results for the same workout, open **Review differences** using the Sync indicator in the header and choose which version to keep. Kelani saves a recovery copy of the other version. To continue on another device, sign in and enable **Sync unfinished workouts and notes on this device too** on both devices. This is off by default. Wait for sync to finish before switching. Only the current workout transfers, including changes made before the first set. The dashboard shows **Start workout** until you log or skip a step. Changing a weight or adding a note alone does not start the workout. If both copies change independently, review both profiles before choosing one. The other profile is saved as a recovery copy. Calendar access and running timers stay on the device. Use matching app versions because older clients do not preserve unfinished workouts in the account. Older app versions transfer fewer settings. When you choose a device profile as the basis, Kelani keeps account preferences missing from that profile. Changes to different rest durations or lift limits can be combined when two devices sync. You can turn sync off in the account window and continue training offline.

With a remembered sign-in and sync enabled, Kelani tries to reconnect automatically when you return online. Keep the app open. If the connection is not ready, Kelani retries after a few seconds. A green check confirms synchronization.

When open workout sync is enabled, you can keep logging sets offline. If the connection drops before an upload is confirmed, Kelani remembers the attempted set changes on this device even after you close and reopen the app. Kelani checks the saved workout before sending your next sets. If another device made different changes, review both versions before choosing one.

If a profile sync request times out, your local data stays on this device. Check your connection, open **Kelani Account** and tap **Try again**. Kelani checks the current account data again before applying changes.

In a supported browser, **Stay signed in on this browser** is off by default. Choose it on a trusted browser to restore your sign-in when you next open Kelani Account. The encrypted renewal credential stays in that browser’s site storage and is excluded from profile sync and Kelani backups. Signing out, disabling sync or clearing site data removes it.

## Optional Calendar and Sharing

After granting Android calendar access, select a calendar and start the first sync manually. Kelani then keeps its workout events up to date. Program and Calendar use one shared plan covering the entire remaining cycle and at least 28 days ahead, extending into later cycles when necessary. Dates and future prescriptions can change after completed workouts or settings changes. Calendar events cover the planned lifting days, not rest days. Event titles use **C5W21 Kelani**. The description retains the technical Kelani identification marker. Generated titles are updated while custom titles are preserved. Title-only updates preserve manually moved event times; existing reminders remain unchanged.

Events receive a reminder at their start time. Reminders you change are preserved, and events you manually delete stay deleted during normal sync. To restore missing appointments still in your future plan, select **Add missing future events again** and then **Sync now**. You can choose to remove Kelani’s events for completed workouts. Your calendar provider may sync events through its own service.

Feedback and issue reporting remain available in About & Updates. You choose what to submit through GitHub or your email app. Email reveals your sender address and possibly your name. See the [privacy policy](privacy-policy.md) for the complete calendar, sharing and update-check details.

## Sharing and Contact

Tap the logo or the version with the information icon to open **About & Updates** over your current screen. The logo and version form one button. This does not reset your training data.

On the Smart Training dashboard, open **Training Focus** above the next workout to see the purpose of each lift or the reason for a recovery day. Opening the explanation leaves your workout unchanged. Use **Start workout**, **Resume workout** or **Open rest day** above the navigation bar to open the current session. The **Resume workout** counter and bar track the circles you have completed or skipped, including preparation, warm-ups, work sets, accessories and cooldown. Even when all circles are marked, open the workout to confirm completion. Tapping the plan still works. On a regular Smart Training dashboard, use the arrows beside the date to preview upcoming days. Training Focus follows the selected day. Tap a future plan to inspect it in read-only mode, or tap its date or **Back to current workout** to return. Your active workout stays unchanged.

The header logo and version open **About & Updates** over the current screen. Closing it returns to the same screen. Screen content adapts to the available width and height: spare room allows larger text, tighter spaces use more compact spacing, and long content remains scrollable. Dashboard, Program, Statistics and Settings use the bottom navigation instead of visible screen titles. Workout keeps its training name, and result screens and dialogs keep their titles. Touch targets keep their consistent sizes. Program identifies every workout as **CxWx**. Program centers the current workout when enough earlier workouts are visible in the list. Near the beginning, the list opens at the first workout. Scroll up to see completed workouts, including earlier cycles, or down to see the full available plan. Future plans can be inspected without starting them or changing saved progress. The Program screen marks today’s and tomorrow’s scheduled workouts with “TODAY” and “TOMORROW” badges, without repeating their dates or adding a separate “NEXT” label. Other scheduled dates and recorded completion timestamps remain visible.

In **About & Updates**, **Share Kelani** shares only the link to kelani.app. If browser sharing is unavailable, Kelani tries to copy the link to your clipboard. In **Statistics → Achievements**, tap an earned medal to view it, choose **Training Streak** to preview completed workouts and streaks, or choose **Strength Records** to preview your Dashboard’s 1RM and e1RM records, total and recent gains. Use the share icon in the preview to continue. You can also share a completed meet, cycle or strength milestone. On the cycle review, **Share my cycle** shares the results and progress chart. If the cycle ends with a meet, **Share meet results** shares the best successful attempt for each lift. The total requires a successful squat, bench press and deadlift. Result cards use successful recorded sets and achievements, not planned or failed weights. Estimated records remain labeled e1RM. Meet totals require a successful result for all three lifts. Cards include your level, cycle and workout number and follow your interface language and weight unit. They exclude names, body measurements, notes and full training backups.

On Android, choose an app and recipient in the system share sheet. The download address is shared as separate text with a clickable link, outside the image. The [download page](https://kelani.app/) highlights a store when it recognizes the recipient’s platform. All download options stay visible. The receiving app decides how image and text appear. Canceling does not change your saved workout. When a browser cannot share images directly, Kelani starts a PNG download. Look for kelani-cycle.png for the cycle summary or kelani-meet.png for meet results in your downloads.

On Google Play installations, **About & Updates → Rate Kelani** opens the store listing. After at least five workouts, closing a training summary may also prompt you for a review. Google Play decides whether to show the prompt. Test versions accept private feedback only.

In **About & Updates**, select **What's new?** for the release highlights or **Contact** to open an email draft. **About Kelani → Technical Information** contains the project link and, on Android, release verification details. Update options depend on your installation channel. **Support Kelani** remains a separate, optional GitHub Sponsors action. Completing training or reaching a milestone no longer prompts you to email feedback.

## Support and Desktop Downloads

Report bugs and suggestions through [GitHub Issues](https://github.com/mburgosfr-star/kelani-sbd-tracker/issues). Do not attach personal training backups publicly.

You can [support development through GitHub Sponsors](https://github.com/sponsors/mburgosfr-star?frequency=one-time). Contributions are optional, require GitHub sign-in and unlock no additional training features.
