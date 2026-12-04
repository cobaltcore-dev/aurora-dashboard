# Color token guardrails

Rules for color usage. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../SKILL.md](../SKILL.md) for the scope legend.

- **COLOR-1** `[scope: design-system]` For color use only Juno theme tokens, i.e. the color class names that contain the word `theme`. Never use a raw Tailwind color class without `theme` in the name (`text-gray-500`, `bg-red-100`, and the like) unless explicitly instructed to do so.
- **COLOR-2** `[scope: design-system]` Use the token that matches the purpose:

  | Purpose                          | Token                       |
  | -------------------------------- | --------------------------- |
  | Standard body text               | `text-theme-default`        |
  | Muted / secondary text           | `text-theme-light`          |
  | High-emphasis keys               | `text-theme-high`           |
  | Error text inline                | `text-theme-error`          |
  | Action toolbar header background | `bg-theme-background-lvl-1` |
  | Danger info box (background)     | `bg-theme-danger-10`        |
  | Danger info box (text)           | `text-theme-danger`         |

- **COLOR-3** `[scope: design-system]` Keep the `error` and `danger` variants semantically distinct: use `error` for system or operation failures (API error, failed mutation); use `danger` for destructive or irreversible actions the user is about to take (delete confirmation). Never swap them for visual effect.
