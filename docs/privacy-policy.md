# Privacy Policy

Last updated: 2026-12-17

Kelani is an offline-first powerlifting tracker for Squat, Bench Press and Deadlift training.

The app is built to work without accounts, ads, tracking or automatic analytics.

## Data collection

Kelani does not automatically collect personal data or send your full training records to the developer or a Kelani server. If you enable calendar integration, brief workout events can reach your chosen calendar provider as described below.

The optional first name or nickname you enter during setup is used for greetings on this device. Kelani stores it separately from your training profile and excludes it from profile sync and JSON backups. You can skip this step.

The app stores your training data locally on your device. This may include:

- Workout data
- Training history, including optional exercise notes
- Bodyweight and body composition entries
- Meet Planner attempts
- Meet prep checklist state
- App settings such as language, rest time, training approach, meet-day preference and equipment weight limits
- Optional calendar settings and links to calendar events created by Kelani

This app data stays on your device unless you choose to export, share or synchronize it. The optional calendar integration described below also writes brief workout events to the calendar you select.

## Local automatic backup history

Android and desktop can retain daily local copies of the same full app data as a manual backup, including training history, records, body data, settings and in-progress workouts. The default retention is 30 calendar days, with options for 7 or 90 days, or the latest backup only. There is at most one daily recovery point per local day and a maximum of 90 daily files. Older daily files are removed only after a new automatic backup is written and verified. Manual exports and the latest backup are excluded from this cleanup. Reserved previous copies of the latest backup or safety copy may also remain locally to recover interrupted file replacement.

When you confirm restoration from Backup History, Kelani first writes and verifies a separate safety copy of your current data. It remains until another restoration replaces it with a new safety copy. The installation's retention preference is stored locally, separately from exported training data. No backup data is sent to a Kelani service. Browsers do not create automatic backup files. These local files do not protect against device loss; keep an independent export outside the app and device. Resetting local training data does not remove separate backup files, which can be managed through the device's file manager.

## Optional feedback and contact

You can choose to contact Kelani or share feedback through your email app or GitHub. Kelani does not send messages automatically. The email action opens a blank message with a Kelani subject. You decide what to write and whether to send it; Kelani does not attach training data or app metadata. Sending email reveals your sender email address, possibly your name, and other metadata normally included by your email provider. GitHub handles information you submit there under its own privacy terms.

Versions through 2.0.64 include a locally generated usage summary with aggregate training counts and settings. Later versions no longer include this feature. Any summary previously sent by email may remain in the recipient's mailbox until deleted.

## Optional achievement sharing

You can share a Kelani image from a completed meet, cycle or strength milestone, or share a dashboard card with your 1RM and e1RM lift records and total, including their recent gains, from Statistics → Achievements. Share Kelani in About & Updates shares only https://kelani.app/. Images are generated on your device. Cards include your experience level, cycle and workout number. A result card can contain achieved meet results, cycle counts and strength records, estimated records or experience-level achievements. The card does not include your name, email address, body measurements, free-text notes or a full training backup. On Android, sharing a meet, cycle or strength milestone opens the system share menu directly. Sharing a future training plan opens the system share menu directly with its date, work sets and accessories. Sharing from a new rep record celebration opens the system share menu with the record and its comparison. In Statistics, sharing a record or list opens the system share menu directly. Improved records include the previous best and the increase. Share all lifts includes every lift and the totals. The accompanying share text contains only the download label and address.

On Android, Kelani writes the image to its private cache and opens the system share sheet only after you choose Share. You choose the receiving app and recipient. The receiving app may transmit or store the image, text and its own account or connection information under its own privacy policy. Kelani does not send the image to the developer or a Kelani server. Each share uses a separate cached image. When you share another image, Kelani tries to remove these copies once they are more than 24 hours old. Otherwise they may remain until the system clears the cache. Browsers that cannot share image files offer an image download and a separate action to copy the download link. Downloaded images and copies sent to others are not removed when you delete your local Kelani training data.

## Optional calendar integration

On iPhone, calendar integration is off by default. Kelani requests full calendar access only when you choose to allow it. This permission covers all calendars. Kelani lists writable calendars and their source names. It checks events in the selected calendar locally to identify workouts by a Kelani URL containing the cycle and workout numbers. It checks previously linked events before updating or removing them. It skips recurring events and invitations. No calendar entries are sent to Kelani’s servers. Your calendar provider may sync these events. You can revoke access in iPhone Settings.

### Android

Calendar integration is off by default and is available in the Android app. If you choose to allow access, Android grants Kelani permission to read and write calendar data. Kelani reads the list of visible, writable calendars, including their names and account names and types, so you can select one. To update or remove an event, Kelani also reads that event's calendar ID, description and deletion status to confirm that it created the event. When reconciling workout events, Kelani can also read future events with its own identity marker in the selected calendar, including their titles and start times, to find stale events whose local link was lost. An unlinked future event is removed only when its identity is now a planned rest day and its title matches a Kelani-generated title. Custom titles and past unlinked events are preserved. Kelani also looks up exact calendar and workout identities to avoid duplicate creation. It removes duplicate copies only when their Kelani identity, times and reminders match, and their titles either match or form Kelani’s generated current/provisional title pair. Copies with other differences are preserved. When initializing a reminder for an existing linked event, Kelani reads whether that event already has reminders.

### Workout scheduling on both platforms

After you select a calendar and start the first sync manually, Kelani can create and update events for current and future, incomplete workouts in that calendar. Program and Calendar share a plan covering the remaining current cycle and at least 28 days ahead, extending into later cycles when needed. Future plans are provisional; dates and durations can change with training results and settings. These predictions do not create completed workouts or change the active program. An event contains a short title (such as `C5W21 Kelani`), its start and end time, the device time zone, and a Kelani marker used to identify the event. It does not contain your weights, PRs, body data or full workout plan. New events receive a reminder at the start time. When upgrading existing linked future workout events, Kelani adds that reminder once if none exists, without changing the event time. Existing reminders are preserved. After initialization, changing or removing reminders in your calendar is respected during later syncs. Calendar notifications are handled by your calendar app and its notification settings. Later automatic syncs update Kelani's own future events. During normal sync, Kelani leaves appointments you deleted in your calendar deleted, even if you change the default time or selected calendar. If you select **Add missing future events again** and then **Sync now**, Kelani can recreate missing appointments for incomplete workouts still in your future plan, including appointments you previously deleted. Kelani may remove one of those future events when it is no longer planned or when you turn calendar integration off. Completed workout events are kept by default. If you enable "Delete completed workouts from calendar", syncing also removes Kelani's linked events for workouts completed in Kelani, including existing events and events dated in the past. Other past events are kept. Turning this option off does not restore deleted events. Kelani checks its ownership marker before deleting any event.

Kelani stores the selected calendar's ID, name, account name and account type, the default start time, your preference for removing completed workout events, and links to its created events with title-format, provisional, identity-verification, duplicate-reconciliation, reminder-initialization and manual-deletion flags in local app data. Those settings and links can also be included in a backup you choose to export. Kelani does not send calendar data to the developer or a Kelani server. Events written to your selected device calendar are handled by that calendar and its provider. Depending on the calendar or account you choose, the provider may synchronize those events to its cloud service and other devices under its own privacy terms.

## Accounts

Local training requires no account or email address. In versions that offer **Kelani Account**, profile sync is off by default. Requesting a sign-in code sends your email address to the configured Supabase service. Its email delivery provider processes your email address to deliver the code. If you choose to stay signed in on Android, Kelani encrypts the session credential using Android Keystore and excludes it from app backups. If you enable profile sync and sign in, Kelani can send completed workout history, records, weigh-ins, strength peaks, training preferences (including rest durations, weight limits, saved load reductions and meet setup), language, update preferences and cycle to your account. Other signed-in devices can retrieve these data. Calendar access and running timers stay local. Unfinished workouts stay local by default. If you also enable unfinished workout sync on a device, the current workout, including exercise notes, set edits and progress, is shared with your account. Enable this option on each supported device where you want to continue training. Disabling it stops further sharing on that device and does not erase the existing account copy. Turning sync off or clearing one device leaves the account copy in place. For questions about your account data or to request its removal, use the contact address below. While Kelani is open with sync enabled, the device with the furthest completed training progress can upload its profile automatically. Other signed-in devices can check for and receive updates automatically. When two versions of the same completed workout conflict, Kelani asks which version to use and saves the other as a local recovery copy.

On iPhone, **Stay signed in on this device** is off by default. If enabled, Kelani stores your email, account identifier, service address and renewal token in the iPhone Keychain. This entry is available only on this device while unlocked. It is excluded from Kelani backups and profile sync. Signing out, turning off sync or resetting Kelani removes it.

In a supported browser, **Stay signed in on this browser** is off by default. Choose it on a trusted browser to restore your sign-in when you next open Kelani Account. The encrypted renewal credential stays in that browser’s site storage and is excluded from profile sync and Kelani backups. Signing out, disabling sync or clearing site data removes it.

If you choose a calendar linked to an external account, that account is managed by the calendar provider, not by Kelani.

## Ads and tracking

Kelani contains no ads, analytics SDK, telemetry or tracking. Feedback and contact are voluntary actions through external services, as described above.

## Update checks

On Android, Kelani reads its own installation source locally to choose the update route. This requires no additional permission and does not send the installation source to the developer or an external service. The source is not included in training backups.

Once you have completed at least five training sessions, closing a new training summary may trigger an optional Google Play review request. A technical failure can be retried after a later session. Kelani stores a local flag after one successful review flow per installation, even if Google Play does not show the dialog. This flag is excluded from backup and sync. Kelani does not send workout details to Google for this request or learn whether you submitted a review.

Play installations use Google Play to check update availability and never query GitHub for updates. Automatic Play checks are enabled by default, at most once every 24 hours. You can turn them off or check manually in About & Updates. Kelani stores the Play preference and last check time locally and sends no workout data with the check. Opening Play uses Google’s service and its privacy terms. If the installation source cannot be determined, Kelani also avoids GitHub update requests and offers a link to Google Play.

On iPhone, Kelani does not contact GitHub to check for updates.

For direct APK installations, other Android stores and the web app, Kelani can check GitHub for a newer public release. Automatic update checks are disabled by default and only begin after you enable them in Settings. Once enabled, they happen no more than once every 24 hours. You can also start a check manually.

A GitHub update check requests only the latest public release metadata. Kelani does not include training data, body data, app settings or a device identifier in that request. As with any internet request, GitHub may receive technical connection information such as your IP address and user agent under its own privacy terms.

The latest result and check time are stored locally on your device. Kelani never downloads or installs an update automatically.

## Data sharing

Kelani does not automatically share your training or body data with the developer. Optional calendar events can be handled and synchronized by your chosen calendar provider as described above. The limited GitHub request used for enabled update checks is described above.

If you use the export, contact or sharing features, you choose what to send and where it goes. That action is controlled by you and may involve other apps and service providers on your device.

## External downloads and optional payments

GitHub and IzzyOnDroid are external distribution services. Their websites may process connection information, cookies and download statistics under their own privacy policies. The app's absence of automatic analytics does not describe these external websites.

Optional GitHub Sponsors contributions are available through the separate Support Kelani link in About & Updates and through the project website. They are handled by GitHub and its payment providers, which may process contact, billing and transaction information under their own privacy policies. If you obtain the app or make a contribution through another external service, that service handles its website and transactions under its own terms and privacy policy.

The developer may receive purchase or supporter information made available by the chosen service to administer support and transactions. These external transactions do not send your local training records or body data from Kelani. There is no payment SDK, account activation or purchase verification inside the app.

## Request Kelani Account Deletion

To request deletion of your Kelani Account and its synchronized data, use **Settings → Kelani Account → Request account deletion** or [email Kelani](mailto:mburgosfr@gmail.com?subject=Kelani%20Account%20Deletion) from the address associated with your account. Include no sign-in codes or training records. Kelani may verify that you own the account before processing the request.

The request covers the account and its synchronized workouts, records, weigh-ins and preferences. You can remove copies on your devices through **Settings → Data & backups → Manage → Delete all data**. Manage exported backup files and calendar events separately.

## Data retention and deletion

Your app data is kept locally on your device. Events added to a selected calendar are kept by that calendar and may also be retained by its provider. Removing Kelani or its app data does not necessarily remove events already written to a calendar.

You can delete your local training data through **Settings → Data & backups → Manage → Delete all data**, after a separate confirmation. You can also clear the app data, uninstall the app, or replace the local record with an imported backup. Resetting the app does not delete separate backup files or events already written to a calendar.

If you train locally, Kelani holds no server-side copy of your profile. If you choose profile sync, your account holds the synchronized data described above. If you voluntarily send an email or other message, that message and its contents may remain in the developer's mailbox until deleted.

## Security

Kelani stores data locally using the storage available on your device. You are responsible for keeping your device and backups secure.

## Contact

For privacy questions, contact:

mburgosfr@gmail.com

## Desktop Apps

The Windows and Ubuntu desktop apps store their profile and
automatic JSON backups locally in the `Kelani SBD Tracker Desktop Prototype`
folder inside the operating system's application data directory. Desktop builds configured for Kelani Account offer the optional profile sync described above. Staying signed in requires operating-system encryption and, on Linux, a supported secure keyring. Desktop notifications use the operating
system. In a Snap build, the translated alert title, body and icon are sent
to the local desktop notification portal. A temporary token received after
a notification click is passed locally between Kelani processes to bring the
window forward; it is not stored or logged. This adds no remote service or
training-data upload. Manual exports go to a location you choose; a cloud-backed folder or
sharing service you choose may synchronize them. External links open in your
normal browser. See the [Windows prototype guide](windows-prototype.md) or
[Ubuntu prototype guide](ubuntu-prototype.md) for
storage locations, backup limitations and current platform differences.
