# Permission / RBAC guardrails

Rules for permissions and access control. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../../SKILL.md](../../SKILL.md) for the scope legend.

> **Engineering conventions** — provisional grouping (see [architecture.md](architecture.md)); candidate to split into a dedicated Aurora engineering skill.

- **PERM-1** `[scope: aurora]` Centralize feature-area permissions in a `use<Feature>Permissions(projectId)` hook with `staleTime: Infinity`.
- **PERM-2** `[scope: aurora]` Name boolean permission props `can<Verb><Noun>` (e.g. `canDeleteFlavor`, `canUpdateVersioning`) — never `isAllowed`, `hasPermission`, `allowed`, or anything else.
- **PERM-3** `[scope: aurora]` Never optimistically show actions before permissions resolve (fail-closed).
- **PERM-4** `[scope: aurora]` When the user lacks a permission, **do not render the control by default.** Render it **disabled, with an explanation** (tooltip or nearby info `Message`) only when explicitly specified for that control — e.g. a broadly-available feature that should stay visible to signal it exists. Decide per this matrix:

  | Situation                                             | Strategy                                                                                                        |
  | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
  | Permission **known**, user lacks it (the default)     | **Do not render** the control.                                                                                  |
  | Explicitly specified to stay visible for this control | **Render disabled** and explain via tooltip / nearby info `Message`.                                            |
  | Permission **cannot be known** ahead of time          | Render the control functional, rely on the API response, show a clear "not authorized" error (least desirable). |

  An authorized-content-but-unauthorized-action failure is handled as an operation/CRUD error, communicating the missing permission clearly.

  > **DataGrid:** this hide-by-default matches the datagrid skill's `INV-14` (permission-gated DataGrid controls — bulk actions, per-row checkboxes, Create — are conditionally rendered, never merely disabled). The "render disabled when specified" opt-in does not apply to those controls; they stay hidden.
