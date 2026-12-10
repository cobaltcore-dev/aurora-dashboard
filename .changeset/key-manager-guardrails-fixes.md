---
"@cobaltcore-dev/aurora": patch
---

Align the Key Manager UI with the Aurora guardrails: add a Delete action to the secret, container, and order detail views (permission-gated, returns to the list on success); drop the internal `jn:` utility-class prefix from list and create-modal components; use the shared `SortInput` for the secrets sort control; and remove the warning banner from the destructive Delete Order confirmation, folding its pending-order caution into the body text.
