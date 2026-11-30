---
"@cobaltcore-dev/aurora": minor
---

Shared File System: keep the navigation path in the address and the breadcrumbs. The Shares list lives at `…/shared-file-system/shares` (the scope root redirects there); a snapshot, share network or security service opened from a share stays under it (Shared File System › Shares › my-share › my-share-network › my-security-service), and each crumb leads back to the page and tab it was opened from. An address whose resources don't belong together redirects to the resource's own page.
