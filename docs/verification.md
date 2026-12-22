# Verification checklist
- Start a session, wait, force-close and reopen; elapsed time includes the gap.
- Start, shut down the phone, reboot, reopen and stop; recorded duration includes shutdown.
- Rapidly tap Start; only one active session exists.
- Stop after midnight; chart attributes the session to wake date.
- Edit and delete a completed session; chart updates.
- Simulate storage failure; no successful start is displayed and retry is available.
- Check small screens, large text, screen reader and Android/iOS builds.

Automated domain tests passed (4/4). Native checks are pending: npm registry DNS is unavailable in the build environment.
