# Verification checklist

## Automated checks

```sh
npm ci
npm test
npx expo-doctor
npx expo export --platform android --platform ios --output-dir .expo/verification
```

The storage tests execute the app's SQL against an in-memory SQLite database using Node's built-in driver. They cover existing databases, transaction rollback, overlap checks and active-session protection. Native bridge behavior and real-device recovery still need the checks below.

## Performance checks

With 5,000 synthetic sessions, the React test run measured these operations before and after the changes to `ebaedfe`. It used a simulated clock and native controls. The counts describe JavaScript work and the rows SQLite returned. Measuring latency requires a device.

| Scenario | Before | After |
| --- | ---: | ---: |
| Week renders in 10 idle seconds | 10 | 0 |
| Full-history sorts in 10 idle seconds | 30 | 0 |
| Full-history sorts in 10 seconds on a previous week while recording | 40 | 0 |
| Rows returned to validate a new session | 5,000 | 0 |
| Rows returned to validate stopping that session | 5,001 | 1 |

A successful write still reloads the history once. To check for regressions, profile the idle and recording states away from midnight and future session boundaries. During steady recording only the stopwatch should update each second. Week changes and day selection should reuse daily totals.

## Device checks

- Start a session, wait, force-close and reopen; elapsed time includes the gap.
- Start, shut down the phone, reboot, reopen and stop; recorded duration includes shutdown.
- Rapidly tap Start; only one active session exists.
- Stop after midnight; chart attributes the session to wake date.
- Edit and delete a completed session; chart updates.
- Simulate storage failure; no successful start is displayed and retry is available.
- Swipe left on Sleep to open Week and right on Week outside the chart to return; tap navigation still works.
- Swipe right on the Week chart (including on a bar) for an older week and left for a newer week; the tab stays on Week. At the current week, further left swipes do nothing.
- A chart tap still selects its day; verify horizontal swipes do not trigger a day tap and vertical scrolling works on the chart.
- Short slow drags, diagonal drags, vertical scrolling and swipes past the first/last tab do not change tabs. Verify that swiping does not interrupt the session editor.
- Switch tabs while sleep is recording; confirm the timer continues.
- Tap a recorded day, another day, and the same day again; confirm the main duration and highlight update, then return to the weekly average.
- Tap an empty day and confirm it shows no recording; tap the chart background, summary, session controls or Week tab to restore the average without blocking other actions.
- The selected date appears in the navigation row below the chart (e.g. Fri, Dec 25). Deselecting it restores the week date range.
- Change weeks using the arrows or chart swipes after selecting a day; the new week's average and date range are shown.
- Drag between tabs and chart weeks slowly; the adjacent page follows the finger. Release short drags or swipe past the latest week to spring back smoothly. Verify rapid gestures, tab taps, week arrows and reduced-motion settings.
- Check small screens, large text, screen reader and Android/iOS builds.
