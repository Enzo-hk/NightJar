# Engineering instructions

Reusable project-level guidance. Apply alongside local project instructions and the user's request; adapt project-specific commands and constraints rather than inventing them.

## Understand before changing
- Read applicable repository instructions, architecture notes, entry points, relevant code and tests. Inspect the working tree; preserve unrelated changes.
- Clarify the observable outcome, constraints, invariant(s), acceptance criteria, and important failure cases. Ask only questions that materially affect the implementation.
- Reuse existing functions, components, conventions, domain types, and contracts before adding new ones. Trace actual behavior instead of relying on file names or documentation alone.
- For meaningful architectural choices, compare viable approaches and recommend the simplest sufficient option. Ask for approval before significant unrequested architecture, public-contract, dependency, data migration, or product-behavior changes; respect an explicitly delegated decision. Routine, low-risk edits do not need a separate planning round.

## Architecture and implementation
- Separate concerns; keep related responsibilities together (high cohesion) and unrelated modules independent (loose coupling).
- Define clear module responsibilities, data ownership, dependency direction, and small explicit public interfaces. Keep implementation details hidden and enforce invariants at mutation and trust boundaries. Preserve existing public contracts unless a change is authorized.
- Prefer deep modules that hide complexity. Keep core business rules independent of UI and infrastructure when beneficial; avoid cyclic dependencies, shared mutable state without ownership, leaked storage details, and competing sources of truth.
- Apply YAGNI and KISS. Do not introduce layers, interfaces, design patterns, dependencies, microservices, or generic abstractions without a concrete benefit. Avoid both duplication of business knowledge and premature deduplication of coincidental similarities.
- Use small, coherent, reversible changes. Preserve unrelated behavior, visual design, accessibility, data, and edge cases. Keep intentional behavior changes separate from refactoring.
- Prevent invalid states where practical using constrained types, state transitions, validations, database constraints, or transactions (poka-yoke). Consider failure, cancellation, lifecycle, concurrency, retries, and recovery where relevant.
- Fix root causes rather than symptoms. Prefer removal of unnecessary code over adding another workaround, but never optimize for line count alone.

## Verification and performance
- Establish a baseline for risky changes; reproduce bugs and add regression tests when feasible. Write tests for observable behavior, invariants, boundary cases, and failures at the appropriate layer.
- Use real integration checks when correctness depends on actual module, database, network, or platform behavior. Mock-only tests are not proof of integration.
- Run the project's relevant existing lint, type, test, build and runtime checks. Add meaningful architecture fitness functions for critical module boundaries if justified; do not install arbitrary checkers or expand scope without reason.
- Optimize measured bottlenecks against representative workloads and explicit budgets. Compare before/after metrics under equivalent conditions; consider latency, memory, CPU, I/O, and user-perceived performance. Never claim improvements without measurement.
- Inspect the final diff for unrelated edits, broken contracts, duplicated logic, dangling references, secrets, and error-handling gaps. Do not disable checks, weaken tests, hide failures, or silently change expectations to pass.
- Report actual checks as passed, failed, or not run with a reason. Distinguish confirmed defects from risks and unverified assumptions. Do not claim bug-free, fully optimized, or release-ready software without sufficient evidence.

## Documentation and communication
- Maintain concise documentation of architectural intent, boundaries, non-obvious invariants, and decisions when it helps future changes. Keep docs accurate; do not duplicate obvious implementation details or create empty documentation structures.
- Explain changes in terms of user-visible behavior and system responsibilities. For substantial work, summarize affected modules, public contracts, trade-offs, verification evidence, remaining risks, and next steps.
- Keep commits focused and understandable when requested. Do not publish, deploy, commit, push, or perform destructive Git operations beyond the user's authorization.

## Reusable skills (when available)
Select only relevant skills instead of loading all workflows:
- `solution-discovery`: research and compare existing technologies and techniques.
- `scope-feature`: turn requirements into a standalone implementation ticket.
- `architecture-design`: propose system/module designs and trade-offs.
- `architecture-review`: detect structural problems and architectural drift.
- `module-contract-design`: define interfaces, ownership, failure semantics and invariants.
- `split-by-contract`: split authorized independent work behind stable interfaces.
- `implement-ticket`: implement a focused accepted ticket.
- `refactoring`: simplify while preserving behavior.
- `quality-audit`: prioritize evidence-based reliability, performance and code-health findings.
- `test-strategy`: identify valuable tests and practical quality gates.
- `verify-change`: verify an actual patch and adjacent regressions.
- `file-purpose-documentation`: document a source file's responsibilities when useful.
- `design-comparison` / `design-critique`: evaluate visual design when relevant.

Use the project's own toolchain and conventions even if a named skill is unavailable.
