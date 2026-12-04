---
"@cobaltcore-dev/aurora": minor
---

Add SSH Key Pairs service under Compute: a list view with name, fingerprint and type columns, and a detail page showing all key metadata including the public key. Accessible at `/compute/ssh-key-pairs`, guarded by Nova availability, and permission-aware (shows an access-denied state when the user lacks `keypairs:list`).
