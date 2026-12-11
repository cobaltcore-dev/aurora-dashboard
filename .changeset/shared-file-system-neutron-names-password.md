---
"@cobaltcore-dev/aurora": minor
---

Shared File System: the share-network detail now shows the Neutron network and subnet as name + ID in the Subnets sub-table and on the subnet detail page. The BFF `getShareNetworkById` resolves the names best effort with one batched Neutron lookup per resource type, and falls back to the ID when a lookup fails or the network is not visible. The first sub-table column is renamed from "Subnet ID" to "Share Network Subnet ID". A new `sharedFileSystem.revealSecurityServicePassword` mutation, with the same permission and ownership checks as `getSecurityServiceById`, backs a concealed Reveal / Hide Password field on the security-service detail; the password is fetched only on Reveal and is never part of the list or detail responses.
