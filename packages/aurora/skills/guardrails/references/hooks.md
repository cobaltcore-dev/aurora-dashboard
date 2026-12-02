# Utility hook guardrails

Rules for reusing shared hooks. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../SKILL.md](../SKILL.md) for the scope legend.

- **HOOK-1** `[scope: aurora]` Reuse these recurring utility hooks; never re-implement their logic inline in a component:

  | Hook                        | Purpose                                                   |
  | --------------------------- | --------------------------------------------------------- |
  | `useProjectId()`            | Read `projectId` from route params                        |
  | `useModal()`                | `[open, toggle]` tuple                                     |
  | `useModalTracking()`        | Analytics: `trackClose`, `markSubmitted`, `resetTracking` |
  | `useSetBreadcrumb()`        | Set breadcrumb label reactively                           |
  | `useErrorTranslation()`     | `translateError(code)`, `isRetryableError(code)`          |
  | `useVirtualizedTableBody()` | Virtual scroll for large tables                           |
