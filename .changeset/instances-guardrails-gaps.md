---
"@cobaltcore-dev/aurora": patch
---

Align the Instances list and detail views with the Aurora guardrails:

- Set the Instances list page size to 30 and choose the `Pagination` variant by page count (`select` for ≤ 8 pages, `input` for ≥ 9), instead of a fixed 50 / `input` (LIST-3).
- Use the single-glyph ellipsis `…` in the loading titles instead of three dots (WRITE-4).
- Title-case the empty-state titles: "No Instances Found" and "No Addresses" (WRITE-1).
- Format the `Created`/`Updated` timestamps for display (localized date/date-time) instead of rendering the raw ISO string.
- Route the list and detail error fallbacks through `useErrorTranslation` so the "unexpected error" copy is standardized app-wide (STATE-7).
