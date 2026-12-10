---
"@cobaltcore-dev/aurora": patch
---

Apply the remaining Aurora guardrails fixes to the Key Manager plugin: reduce list page size to 30 with a single consistent pagination variant, use a Stack for the pagination wrapper, handle the empty-page step-back in the delete flow instead of an effect, render the container detail as a single-column description list, migrate the create secret/container/order modals to @tanstack/react-form with Zod validation and disabled inputs during submit, and replace the single-item overflow menu on the detail pages with a direct Delete button.
