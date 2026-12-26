# NightJar architecture

NightJar is a small modular application. Keep the existing single app and SQLite
database; extra services, repositories, frameworks or generic abstractions are
not needed for the current requirements.

## Dependency direction

```text
App (composition, navigation)
  ├─ navigation (gesture decisions and spring coordination)
  ├─ screens / components (rendering, native controls, editor draft)
  │    └─ domain (session rules, dates, weekly read model)
  └─ useSleepHistory (history snapshot, clock, lifecycle, write lock)
       ├─ domain
       └─ storage (SQLite)
            └─ sessionRules (shared write validation)
```

Screens receive rows and callbacks; they do not open databases. Pure domain
modules do not import React Native, storage, navigation or UI. Storage validates
inside existing transactions and does not depend on picker or chart policy.
The compatibility exports in sleep.js and sessionEdit.js refer to the same
shared functions, not duplicate implementations.

## Contracts and state ownership

| Boundary | Ownership and guarantees |
| --- | --- |
| Session store | Persisted epoch-millisecond rows; active end is null. At most one active row. Start/stop/edit enforce time and overlap rules within SQLite transactions; delete targets completed rows only. List returns newest starts first. |
| Session rules | Half-open intervals; adjacent endpoints can touch; zero-duration legacy rows occupy no time. A new edit/stop requires a positive duration; edits cannot end in the future. Timer decision remains start/stop/wait/review. |
| History hook | Owns the loaded snapshot, error/loading state, write lock, wall-clock invalidation, retry and refresh after writes. Returns action and callbacks; does not decide which screen to show. |
| Weekly read model | Credits completed time by local wake day and de-duplicates overlapping time in historical data. Current-week list deliberately includes future-dated completed records for repair; chart excludes future/active rows. Earlier weeks use local Monday boundaries. |
| Navigation | Owns committed tab/week/selection plus transient animation state; visibility and swipe rules remain unchanged. |
| Session editor | Owns only the unsaved draft and native picker state; storage revalidates the draft on save. |

## Guardrails and remaining verification

Run `npm test`: the architecture tests enforce current static import boundaries,
and domain and SQLite tests cover interval and history behavior. The checks are
not a full dependency parser and do not prove native runtime behavior. Use
[device verification](verification.md) for timer restart, native pickers, rapid
gestures, lifecycle, and accessibility. Real-device profiling is required before
claiming a frame-rate or latency improvement.

The history hook retains the prior lifecycle and refresh behavior. Overlapping
foreground refreshes and pending native SQLite operations deserve dedicated
device/integration coverage if lifecycle issues are observed. No schema change
or new runtime dependency is necessary for this separation.

## Review findings resolved by this refactor

| Priority | Evidence | Resolution |
| --- | --- | --- |
| Medium (maintainability) | App owned both pager coordination and storage lifecycle/write serialization. | Extract a focused history hook, retaining the current public screen props and storage operations. |
| Medium (coupling) | Storage imported validation through the session editor and weekly sleep module. | Move shared interval and mutation rules into the pure sessionRules module, retaining existing exports. |
| Low (testability) | Week embedded wake-date filtering and the future-record repair exception inside rendering. | Extract and test the pure history selection rule, preserving row order and boundary semantics. |

Remain with the current navigation architecture and SQL schema: existing tests
already exercise gesture interruptions, reduced motion, overlap checks and
transaction rollback. No measured bottleneck warrants optimization here.
