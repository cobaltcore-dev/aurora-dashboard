# Permission / RBAC guardrails

Rules for permissions and access control. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../../SKILL.md](../../SKILL.md) for the scope legend.

> **Engineering conventions** — provisional grouping (see [architecture.md](architecture.md)); candidate to split into a dedicated Aurora engineering skill.

- **PERM-1** `[scope: aurora]` Centralize feature-area permissions in a `use<Feature>Permissions(projectId)` hook with `staleTime: Infinity`.
- **PERM-2** `[scope: aurora]` Name boolean permission props `can<Verb><Noun>` (e.g. `canDeleteFlavor`, `canUpdateVersioning`) — never `isAllowed`, `hasPermission`, `allowed`, or anything else.
- **PERM-3** `[scope: aurora]` Never optimistically show actions before permissions resolve (fail-closed).
- **PERM-4** `[scope: aurora]` When the user lacks a permission, **render the control disabled by default** and explain why (tooltip or nearby info `Message`). Hiding a control entirely is the _exception_, reserved for features available only to a very limited set of users (e.g. super-admin / highly privileged roles) or for highly sensitive actions. Decide per this matrix:

  | Situation                                                                                        | Strategy                                                                                                        |
  | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
  | Permission **known**, user lacks it (the common case)                                            | **Render disabled** and explain via tooltip / nearby info `Message`.                                            |
  | Permission **known**, feature only for a very limited / super-admin audience or highly sensitive | **Do not render** the control at all (the exception).                                                           |
  | Permission **cannot be known** ahead of time                                                     | Render the control functional, rely on the API response, show a clear "not authorized" error (least desirable). |

  An authorized-content-but-unauthorized-action failure is handled as an operation/CRUD error, communicating the missing permission clearly.

  > **DataGrid exception (to be reconciled with ui-components):** the datagrid skill's `INV-14` requires DataGrid permission-gated controls (bulk actions, per-row checkboxes, Create) to be _hidden, never merely disabled_ — the inverse of this default. DataGrid controls follow the skill (`INV-14`); the mismatch is to be raised with the ui-components team to align the skill with this policy.
