# Kelani SBD Tracker for Ubuntu

Kelani SBD Tracker is available for Ubuntu 24.04 or newer on amd64 (x86-64).

## Install and Update with APT

On Ubuntu 24.04 (64-bit Intel or AMD), you can add the official Kelani APT repository once and receive future Kelani releases through Ubuntu's normal updates. If you already installed the official .deb, APT updates the same app and keeps your local training profile.

Run this setup once in Terminal. Ubuntu asks for your administrator password. The setup checks the archive's public key and limits this repository to the Kelani package.

```sh
(
  set -eu
  work=$(mktemp -d)
  trap 'rm -rf -- "$work"' EXIT
  export GNUPGHOME="$work/gnupg"
  mkdir -m 700 "$GNUPGHOME"
  base=https://mburgosfr-star.github.io/kelani-apt

  curl -fsS "$base/kelani-archive-keyring.gpg" -o "$work/key.gpg"
  fingerprint=$(gpg --batch --show-keys --with-colons "$work/key.gpg" |
    awk -F: '$1 == "pub" { primary = 1 } $1 == "fpr" && primary { print $10; primary = 0 }')
  if [ "$fingerprint" != "4C695FA855F89F35390EBDEC5D8D29F11A8DC699" ]; then
    printf '%s\n' 'Unexpected Kelani archive key. Setup stopped.' >&2
    exit 1
  fi

  sudo install -d -m 0755 /etc/apt/keyrings
  sudo install -m 0644 "$work/key.gpg" /etc/apt/keyrings/kelani-archive-keyring.gpg
  sudo tee /etc/apt/sources.list.d/kelani.sources >/dev/null <<SOURCES
Types: deb
URIs: $base
Suites: noble
Components: main
Architectures: amd64
Signed-By: /etc/apt/keyrings/kelani-archive-keyring.gpg
SOURCES

  sudo tee /etc/apt/preferences.d/kelani >/dev/null <<'PREFERENCES'
Package: kelani-desktop-prototype
Pin: release o=Kelani,n=noble
Pin-Priority: 500

Package: *
Pin: release o=Kelani,n=noble
Pin-Priority: -1
PREFERENCES

  sudo apt update
  sudo apt install kelani-desktop-prototype
)
```

Open **Kelani SBD Tracker** from the applications menu. The package keeps its original internal name so Ubuntu can update existing installations.

If you prefer manual installation, [download the official Ubuntu .deb from itch.io](https://kelburgos.itch.io/kelani-sbd-tracker-ubuntu). To update a manual installation, close Kelani and install the new .deb over the existing one. Keep an independent JSON backup of your training data.

## Install and Update

[Download the official Ubuntu package on itch.io](https://kelburgos.itch.io/kelani-sbd-tracker-ubuntu). The download is free, with an optional contribution.

Open the downloaded `.deb` with your Ubuntu software installer. If the installer cannot install or update the package, open a terminal in the download folder and specify the downloaded file:

```sh
sudo apt install ./Kelani-Ubuntu-2.0.98-amd64.deb
```

Open Kelani from the applications menu. Version 2.0.98 may still appear as **Kelani SBD Tracker Prototype** there.

Before updating, export a JSON backup. Close Kelani and install the newer `.deb` over the existing installation. Keep your existing application data.

On GNOME, pinning the app to the dock can hide it from the applications grid.
It remains installed and can be opened from the dock or application search.
Unpin it if you prefer to see it in the grid.

The package installs the app in `/opt/kelani-desktop-prototype`, an application
menu entry, an icon and a dedicated AppArmor profile. The profile allows user
namespaces for this fixed application path so that Electron can run its sandbox
on current Ubuntu. It does not turn off AppArmor or change system-wide namespace
settings. The package does not install a setuid sandbox helper. Never launch
with `--no-sandbox` or disable system security if a launch is blocked; report
the message instead.

## Test

Start with a disposable profile. Check the five screens, window resizing,
unfinished sets after a restart, JSON export/import and a timer while the
window is minimized. Send a test notification through Settings → Rest timer
alerts. Your Ubuntu notification settings can suppress its sound or display.

Each timer alert plays one short sound from the desktop process, including
when the window is minimized. The Ubuntu banner is silent, and the in-app
ready message adds no second sound. Sound uses the normal system audio output
and volume; muted output remains silent. The DEB installs `paplay` through
Ubuntu's `pulseaudio-utils` package for sound playback.

Keep the app running for timer notifications. Closing its window quits it.
Notifications during sleep are not guaranteed; the deadline is checked on
resume. Windows notification registration and Microsoft Store packaging still
need a separate Windows test later.

## Profile and Sync

Kelani stores your profile on this device. To synchronize it with your other devices, enable synchronization and sign in to the same Kelani account on each device. Keep a separate JSON backup for recovery.

Kelani uses its own local data folder. On a default Ubuntu installation:

```text
~/.config/Kelani SBD Tracker Desktop Prototype
```

Automatic JSON backups and the previous copy are in its `Backups` folder. Daily recovery points and the safety copy used before restoration are in `Backups/History`. Manage retention and restoration in **Settings → Data & backups → Manage → Backup History**; see the [backup guide](user-guide.md#automatic-backup-history).

## Snap Notification Integration

The desktop source also supports notifications inside a strict Snap. This is
not a published Snap Store download. The DEB installation above is unchanged.

Snap builds send the translated alert title, body and icon to the local desktop
notification portal. Clicking an alert passes a temporary activation token to
Kelani so it can show its window. The token is not saved or logged. Sound uses
the player bundled inside the Snap; no host audio executable is required.
Closing Kelani stops the notification helper. Keep the app running for alerts.

Snap data stays inside that package's own application-data directory, separate
from the DEB and Android profiles. A Snap does not automatically import either
profile. Use an independent JSON export if you later choose to migrate.

For packaging, use a Snap name without hyphens or underscores. The desktop ID
must be `snap.<snap-name>.desktop`, with a session D-Bus slot named
`snap.<snap-name>` and that same ID declared in the desktop interface. The
bundle needs the GNOME 46/core24 runtime, its Python/Gio bindings, and
`bin/paplay`. The desktop packager leaves `portal-notifications.py` outside
ASAR and provides a real icon file for Gio. Keep Electron's renderer sandbox
enabled. A notification-service failure disables alerts, not offline training.

## Feedback and Support

Report problems through the repository's GitHub Issues. Include the Ubuntu and
package versions and steps to reproduce the problem. Do not attach personal
training backups to a public issue.

If Kelani helps your training, you can optionally
[support development with a one-time contribution](https://github.com/sponsors/mburgosfr-star?frequency=one-time).
Support is not required to use the app.

## Remove

Remove `kelani-desktop-prototype` through your package manager. Its program,
menu entry and AppArmor profile are removed. Your personal prototype data is
left intact; removal does not delete training records or backups.

## Build from Source

After `npm ci`, run `npm run desktop:package:ubuntu` on Ubuntu. This downloads
the pinned official Linux Electron runtime when it is not cached, creates the
desktop package, checks its executable/archive and builds the DEB using
`dpkg-deb`. Building does not install the package or load the AppArmor profile.
The package checks also require `desktop-file-validate` from Ubuntu's
`desktop-file-utils` package.

GitHub CI prepares a checksum-pinned Ubuntu 24.04 amd64 copy of this validator
with `node scripts/ensure-desktop-validator.cjs`. It downloads only the tool
from approved Ubuntu HTTPS sources, checks its size, SHA-256 and package
identity, and tests both a valid and an invalid desktop entry before adding
it to the job's path. Downloads have bounded timeouts and an alternate source;
network or integrity failures still block validation. This avoids refreshing
all Ubuntu package indexes for one small build tool. The validator is not
included in the Kelani application. When updating the tool pin, verify the
version, size and SHA-256 against the linked official Ubuntu package page and
run `node scripts/test-desktop-validator.cjs` plus the Ubuntu package check.

The final DEB is inspected for its menu entry, real Kelani icon, runtime files,
ownership, permissions and checksum. The same check runs in GitHub CI.

The output folder also contains a `.deb.sha256` file. Verify a downloaded
package before installation, from the folder containing both files:

```sh
sha256sum --check Kelani-Ubuntu-Prototype-amd64.deb.sha256
```
