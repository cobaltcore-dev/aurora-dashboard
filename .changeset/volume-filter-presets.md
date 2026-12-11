---
"@cobaltcore-dev/aurora": patch
---

- Add All and Available presets to the volumes list.
- Adjust volume and snapshot filter widths, order filter fields by table columns with extra fields alphabetically last, and sort status options alphabetically.
- Resolve attached server names through a Volume-local Nova lookup in volume details with an ID fallback, and document its request cost and caching.
- Remove the unused Compute server-name lookup introduced for volume attachments.
