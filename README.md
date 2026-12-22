# Kelani

**Plan your Squat, Bench Press and Deadlift training, log your sets and follow your strength progress offline.**

Kelani is an open-source powerlifting app for independent lifters, available on Android, Windows, and Ubuntu. You can train offline without an account. There are no ads or subscriptions. Available in **English, Dutch and Catalan**.

## Download

[Download Kelani](https://kelani.app/)

- [Google Play](https://play.google.com/store/apps/details?id=com.kelani.sbdtracker&referrer=utm_source%3Dgithub%26utm_medium%3Dreferral%26utm_campaign%3Dkelani_android) for Android 7.0 or later. One-time purchase.
- [Microsoft Store](https://apps.microsoft.com/detail/9P8L4HZD8BFD?cid=kelani-github) for Windows. Try it for 7 days before buying. [Watch the Windows demo](https://youtu.be/FwmgobVob9U).

Existing users: export a JSON backup before updating. Official Android package: `com.kelani.sbdtracker`. See [installation, updates and migration](docs/user-guide.md#installation-and-backups) and [download verification](VERIFY.md).

[Install and update on Ubuntu via APT](docs/ubuntu-prototype.md#install-and-update-with-apt) (24.04 or later, amd64).

## How Smart Training Works

Kelani builds an adaptive SBD route. By default, new profiles finish each cycle with a transition week using the percentages from week 2. If you include Meet Day, the cycle finishes with a taper, the meet and recovery. Your confirmed strength determines the weights; workout feedback adjusts the route.

- Follow warm-ups, top sets and back-off work in a clear workout grid.
- Record sets and use a rest timer with sound and Android notifications.
- Review past workouts, preview upcoming sessions and track records, estimated 1RM and body statistics.
- Customize preparation and accessories, keep JSON backups and optionally add workouts to an Android calendar.

[Watch the 54-second workout walkthrough](https://youtu.be/Mef-cURPMCI) to see how to log sets, rate a session and find your next workout.

See the [user guide](docs/user-guide.md) for training rules and settings.

## Screenshots

<details>
<summary>View Dashboard, Program, Workout and Statistics</summary>

Version 2.0.63, with fictional demo data.

| Dashboard | Program |
|---|---|
| ![Kelani dashboard](docs/assets/screenshots/dashboard.png) | ![Kelani Program screen](docs/assets/screenshots/smart-training.png) |

| Workout | Statistics |
|---|---|
| ![Kelani workout](docs/assets/screenshots/workout.png) | ![Kelani statistics](docs/assets/screenshots/stats.png) |

</details>

## Privacy

Core training works offline. On builds that offer Kelani Account, you can optionally synchronize your profile. Kelani has no automatic analytics. Optional calendar events may sync through your selected calendar provider; optional update checks contact GitHub. You choose whether to export or share data. Read the [privacy policy](docs/privacy-policy.md).

## Help and Contribute

[Report a problem or suggest an improvement](https://github.com/mburgosfr-star/kelani-sbd-tracker/issues). Please do not post personal training backups publicly.

[Support development through GitHub Sponsors](https://github.com/sponsors/mburgosfr-star?frequency=one-time). Contributions are optional and unlock no app features.

## Development

Use Node.js 22 and, for Android builds, Java 21.

```bash
npm ci
npm run security:check
npm test -- --runInBand
npm run build
```

Maintained by [Kel](https://github.com/mburgosfr-star). [MIT License](LICENSE) · [Project identity](BRANDING.md) · [Release history](https://github.com/mburgosfr-star/kelani-sbd-tracker/releases).
