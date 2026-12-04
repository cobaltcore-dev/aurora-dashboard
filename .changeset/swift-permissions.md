---
"@cobaltcore-dev/aurora": patch
---

Swift object storage — permission-gating for container and object actions:

- **Container actions**: Gate *Manage Access*, *Configure Versioning*, *Configure Static Website*, *Empty Container*, and *Delete Container* menu items on the corresponding permissions; always render *Edit/Preview Metadata* but show it as *Preview Metadata* when the user lacks update permission.
- **Object actions**: Gate *Share URL*, *Edit/Preview Metadata*, *Copy*, *Move/Rename*, *Schedule Deletion*, and *Delete* row menu items on the corresponding permissions; always render the metadata item, labelling it *Preview Metadata* when update is unavailable; gate *Upload Object*, *Create Folder*, and bulk *Actions* toolbar controls.
- **Metadata preview mode**: Opening a metadata modal without update permission shows a read-only view — title changes to *Preview … Metadata*, quota fields are replaced by a description list, all inputs are locked, *Add Property* and per-row *Edit/Delete* controls are hidden, and the footer shows a single *Close* button.
- **Fail-closed**: All gated controls are hidden while permissions are loading or on error.
