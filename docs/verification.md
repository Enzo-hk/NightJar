# Verification checklist
- Start a session, wait, force-close and reopen; elapsed time includes the gap.
- Start, shut down the phone, reboot, reopen and stop; recorded duration includes shutdown.
- Rapidly tap Start; only one active session exists.
- Stop after midnight; chart attributes the session to wake date.
- Edit and delete a completed session; chart updates.
- Simulate storage failure; no successful start is displayed and retry is available.
- Swipe left on Sleep to open Week and right on Week outside the chart to return; tap navigation still works.
- Swipe right on the Week chart (including on a bar) for an older week and left for a newer week; the tab stays on Week. At the current week, further left swipes do nothing.
- A chart tap still selects its day; verify horizontal swipes do not trigger a day tap and vertical scrolling works on the chart.
- Short/diagonal drags, vertical scrolling and swipes past the first/last tab do not change tabs. Edit text fields and verify swiping does not interrupt input.
- Switch tabs while sleep is recording; confirm the timer continues.
- Tap a recorded day, another day, and the same day again; confirm the main duration and highlight update, then return to the weekly average.
- Tap an empty day and confirm it shows no recording; tap the chart background, summary, session controls or Week tab to restore the average without blocking other actions.
- The selected date appears in the navigation row below the chart (e.g. Fri, Dec 25). Deselecting it restores the week date range.
- Change weeks using the arrows or chart swipes after selecting a day; the new week's average and date range are shown.
- Drag between tabs and chart weeks slowly; the adjacent page follows the finger. Release short drags or swipe past the latest week to spring back smoothly. Verify rapid gestures, tab taps, week arrows and reduced-motion settings.
- Check small screens, large text, screen reader and Android/iOS builds.

Automated tests passed (16/16: sleep domain, day selection, swipe navigation and animation geometry). Native checks are pending: npm registry DNS is unavailable in the build environment.
