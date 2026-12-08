# Component library guardrails

Rules for which component to use. IDs are stable; the `[scope: …]` tag is migration metadata only — every rule is binding. See [../SKILL.md](../SKILL.md) for the scope legend.

- **COMP-1** `[scope: aurora]` Use Juno UI components for UI primitives, and the prescribed application components below where they apply. Never use a raw HTML element (`<div>`, `<table>`, `<button>`, `<input>`, `<select>`) where a Juno or prescribed app equivalent exists.

  | Purpose                       | Required component                                                             |
  | ----------------------------- | ------------------------------------------------------------------------------ |
  | Page header                   | `ContentHeader` from `@/client/components/ContentHeader/ContentHeader`         |
  | All tabular data              | `DataGrid`, `DataGridRow`, `DataGridHeadCell`, `DataGridCell`                  |
  | Toolbar above a table         | `DataGridToolbar`                                                              |
  | Key-value detail views        | `DescriptionList`, `DescriptionTerm`, `DescriptionDefinition`                  |
  | Two-column key-value (modal)  | `TwoColumnDescriptionList` from `@/client/components/TwoColumnDescriptionList` |
  | Page / view title (`h1`)      | `ContentHeading` (page headers wrap it via `ContentHeader`)                    |
  | Loading / empty / error state | `Status`                                                                       |
  | Inline banner messages        | `Message`                                                                      |
  | Pagination                    | `Pagination`                                                                   |
  | Primary layout primitive      | `Stack`                                                                        |
  | All modals / dialogs          | `Modal`                                                                        |
  | Form layout                   | `Form`, `FormRow`, `FormSection`                                               |
  | Text inputs                   | `TextInput`                                                                    |
  | Dropdowns                     | `Select`, `SelectOption`                                                       |
  | Search bar                    | `SearchInput`                                                                  |
  | Loading spinner               | `Spinner` (`variant="primary"`)                                                |
  | Context menus                 | `PopupMenu`, `PopupMenuToggle`, `PopupMenuOptions`, `PopupMenuItem`            |
  | Action buttons in a row       | `ButtonRow`                                                                    |
  | Tab navigation                | `TabBar`, `TabBarItem`                                                         |
  | Toast notifications           | `toast` imperative API (`toast.success`, `toast.error`, `toast.warning`)       |
  | Copyable text                 | `ClipboardText` from `@/client/components/ClipboardText`                       |
  | Sort control                  | `SortInput` from `@/client/components/ListToolbar/SortInput`                   |

  **Headings:** `ContentHeading` renders an `<h1>` and is the page/view title only — it has no level prop and is not a section-heading component. Section headings below the title (`h2`–`h6`) have no Juno equivalent; use semantic raw `<h2>`–`<h6>` elements, following GEN-4 / GEN-5 for the outline. Raw heading tags are therefore expected here and are not a COMP-1 violation.
