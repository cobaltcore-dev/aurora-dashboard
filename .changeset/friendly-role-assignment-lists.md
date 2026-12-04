---
"@cobaltcore-dev/aurora": minor
---

- Add read-only project Users, Groups and Roles lists with standard search headers, BFF free-text search, role filters and pagination.
- Show role counts in lists and available role-assignment sources in read-only user/group details.
- Validate project relationships before identity lookups and preserve allowed role data when directory access is denied.
- Support unversioned Identity catalog endpoints and retain safe HTTP status information for failed reads.
- Add advisory Identity permission checks while retaining Keystone authorization for every read.
- Stop verbose policy traces during routine permission checks.
- Preserve search focus and typed spaces while list state changes, and keep role filters and count headers readable.
- Show readable role names for implied sources without redundant labels or generic implication-chain warnings.
- Keep role names as plain text without role detail pages or cross-links, and make IDs in the Users, Groups and Roles lists and identity-detail role tables copyable.
