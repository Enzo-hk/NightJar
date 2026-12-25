# Verification checklist
- Start a session, wait, force-close and reopen; elapsed time includes the gap.
- Start, shut down the phone, reboot, reopen and stop; recorded duration includes shutdown.
- Rapidly tap Start; only one active session exists.
- Stop after midnight; chart attributes the session to wake date.
- Edit and delete a completed session; chart updates.
- Simulate storage failure; no successful start is displayed and retry is available.
- Swipe left on Sleep to open Week and right on Week to return; tap navigation still works.
- Short/diagonal drags, vertical scrolling and swipes past the first/last tab do not change tabs. Edit text fields and verify swiping does not interrupt input.
- Switch tabs while sleep is recording; confirm the timer continues.
- Check small screens, large text, screen reader and Android/iOS builds.

Automated tests passed (7/7: sleep domain and tab swipe logic). Native checks are pending: npm registry DNS is unavailable in the build environment.
