---
"@cobaltcore-dev/aurora": minor
---

- Add read-only project Users, Groups and Roles lists with standard search headers, BFF free-text search, role filters and pagination.
- Show role counts in lists and available role-assignment sources in read-only user/group details.
- Validate project relationships before identity lookups and preserve allowed role data when directory access is denied.
- Link readable implied-role sources to role details in the current project context.
- Support unversioned Identity catalog endpoints and retain safe HTTP status information for failed reads.
- Add advisory Identity permission checks while retaining Keystone authorization for every read.
- Stop verbose policy traces during routine permission checks.
- Preserve search focus and typed spaces while list state changes, and keep role filters and count headers readable.
- Show readable linked role names for implied sources without redundant labels or generic implication-chain warnings.
- Add read-only role definition details, link role names in catalogs and identity details to them, and make the separate role IDs in identity details copyable.
