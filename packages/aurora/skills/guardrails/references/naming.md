# Naming guardrails

Rules for file and component names. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../SKILL.md](../SKILL.md) for the scope legend.

- **NAME-1** `[scope: aurora]` Name files and components by their artifact type:

  | Artifact       | Convention                                         | Example                        |
  | -------------- | -------------------------------------------------- | ------------------------------ |
  | Route entry    | `index.tsx`, `$resourceId.tsx`                     | `$flavorId.tsx`                |
  | List container | `<Resource>ListContainer.tsx`                      | `FlavorListContainer.tsx`      |
  | Table view     | `<Resource>Table.tsx` or `<Resource>TableView.tsx` | `CorsRulesTable.tsx`           |
  | Modal          | `<Verb><Resource>Modal.tsx`                        | `CreateFlavorModal.tsx`        |
  | Toast helpers  | `<Resource>ToastNotifications.tsx`                 | `BucketToastNotifications.tsx` |
  | Tab container  | `<Resource>Tab.tsx`                                | `CorsRulesTab.tsx`             |
  | Form           | `<Resource>Form.tsx`                               | `CorsRuleForm.tsx`             |
  | Validation     | `<domain>Validation.ts`                            | `flavorValidation.ts`          |
  | Utility        | `camelCase.ts`                                     | `corsUtils.ts`                 |
  | Hook           | `use<PascalCase>.ts`                               | `useCephPermissions.ts`        |
  | Store          | `<resource>Store.ts`                               | `objectDownloadStore.ts`       |
  | Test           | `<ComponentName>.test.tsx` (co-located)            | `FlavorListContainer.test.tsx` |

- **NAME-2** `[scope: aurora]` Never use the lowercase-dash convention (`create-flavor-modal.tsx`) or a generic name (`Modal.tsx`, `Table.tsx`). Co-locate a test with its source as `<ComponentName>.test.tsx`, never in a separate directory.
