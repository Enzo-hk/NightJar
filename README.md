# Nightjar
A minimal, offline-first manual sleep tracker for Android and iOS. Press Start sleeping before bed and Wake up in the morning. It measures the interval between taps, not physiological sleep.

## Install on your phone
### Quick development preview
Install Node.js 22 (22.13 or newer) or Node.js 24 (24.3 or newer) on your computer and Expo Go on your phone. Clone this repository, then run:
```sh
git clone https://github.com/Enzo-hk/NightJar.git
cd NightJar
npm ci
npx expo-doctor
npx expo start --go --clear
```
Scan the QR code in Expo Go (Android) or Camera (iOS). Expo Go must support the project's Expo SDK 58; if not, use a compatible development build or upgrade the SDK. Both devices should be on the same network.

### Standalone Android APK
Run `npx eas-cli@latest login`, `npx eas-cli@latest build:configure`, then `npx eas-cli@latest build --platform android --profile preview`. Open the resulting build link on Android and install the APK, allowing installation from that source if prompted. An Expo account is required for cloud builds. iOS standalone distribution requires Apple signing and provisioning.

## Architecture
- `App.js`: safe area, navigation and screen composition.
- `src/screens/Sleep.js`: stopwatch and single session action.
- `src/screens/Week.js`: Monday-to-Sunday chart, history, editing and deletion.
- `src/domain/sleep.js`: pure elapsed-time, formatting and weekly history/aggregation rules.
- `src/domain/sessionRules.js`: shared timer and session mutation invariants.
- `src/hooks/useSleepHistory.js`: history loading, lifecycle, clock invalidation and serialized writes.
- `src/storage/sessions.js`: SQLite persistence, schema and parameterized queries.
- `src/theme.js`: shared dark palette.
- `src/navigation/` handles gesture decisions, interruptions and spring motion.
- `src/components/SessionEditor.js` uses native pickers and validation from `src/domain/sessionEdit.js`.
- `tests/` covers domain logic, gestures, architecture boundaries and SQLite transactions.
- `docs/`: design comparison, [architecture contracts](docs/architecture.md) and verification checklist.

## Design
Open [the interactive comparison](docs/design-comparison.html) locally in a browser. Quiet clock was selected for bedtime clarity and fidelity to the stopwatch reference. The prototypes use sample data.

## Timing and privacy
SQLite stores epoch milliseconds before confirming start. A partial unique index prevents two active sessions. Stopping updates the same row. The UI derives elapsed time from the current wall clock, not a counter. No code runs when powered off. Clock changes can distort elapsed time; a backward clock prevents saving an invalid interval. Completed sessions count toward the local wake-up date, including naps. Missing days are excluded from the average. Changing timezone can change grouping. Data remains local; uninstalling or clearing app data may erase it. No cloud backup or automatic sleep detection.

## Verify
Run `npm test` for the domain, gesture and SQLite tests. See the [verification checklist](docs/verification.md) for export commands and device checks.
