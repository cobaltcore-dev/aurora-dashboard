# Import guardrails

Rules for import ordering and paths. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../SKILL.md](../SKILL.md) for the scope legend.

- **IMPORT-1** `[scope: aurora]` Order imports in these groups:

  1. React / framework (`react`, `@tanstack/react-router`, `@tanstack/react-form`, `zod`)
  2. i18n (`@lingui/react/macro`, `@lingui/core/macro`)
  3. tRPC client (`@/client/trpcClient`)
  4. Juno components (`@cloudoperators/juno-ui-components`)
  5. Server types (`@/server/...`)
  6. Shared client utilities / hooks (`@/client/utils/...`, `@/client/hooks/...`)
  7. Local sibling components (`./ComponentName`)
  8. Local hooks / stores (`./hooks/...`)

- **IMPORT-2** `[scope: aurora]` All imports must use `@/` path aliases. Never use relative `../../` traversal beyond one level.
