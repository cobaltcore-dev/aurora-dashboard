# URL state guardrails

Rules for persistent UI state. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../SKILL.md](../SKILL.md) for the scope legend.

- **URL-1** `[scope: aurora]` All persistent UI state must live in URL search params, so it survives a page refresh and is shareable by link:

  | State type              | Examples                  |
  | ----------------------- | ------------------------- |
  | Sort                    | `sortBy`, `sortDirection` |
  | Search                  | `search`                  |
  | Pagination              | `page`                    |
  | Active tab              | `tab`                     |
  | Hierarchical navigation | `prefix`                  |

  ```tsx
  navigate({ search: (prev) => ({ ...prev, sortBy: newValue }) })
  ```

  Never hold such state in `useState`.

- **URL-2** `[scope: aurora]` Use a local mirror state for debounced search inputs, and sync it back on external navigation via `useEffect`.
