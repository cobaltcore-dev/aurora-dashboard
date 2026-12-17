---
"@cobaltcore-dev/aurora": minor
---

Shared File System: share snapshots (including a share's source snapshot), share-network subnets, share servers and security services opened from a share network now open in a side Panel on their parent detail page instead of a page of their own. The state lives in the URL (`?panel=<kind>&id=<id>`, next to `tab`; a security service from a share network is `?tab=security-services&panel=security-service&id=<id>`), so an opened Panel can still be shared and reloaded, and Back closes it. Every Shared File System Panel is 50% of the screen width and shows its fields in one column without a "General … Data" heading (a product decision that departs from guardrails DETAIL-2; the top-level security-service page keeps its heading and two columns).

**Breaking:** the former leaf addresses are removed, without redirects: `…/shares/$shareId/snapshots/$snapshotId`, `…/shares/$shareId/source-snapshot/$snapshotId` (and their `/source-share/…` children), `…/subnets/$subnetId` and `…/share-servers/$shareServerId` (under both `share-networks/$shareNetworkId` and `shares/$shareId/share-network/$shareNetworkId`), and `…/share-networks/$shareNetworkId/security-services/$securityServiceId` and `…/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId` (with their `security-services/` index redirects). Old links now hit the router's not-found handling.

**Analytics:** the router actions `shared-file-system.snapshots.detail`, `shared-file-system.share_network_subnets.detail` and `shared-file-system.share_servers.detail` are no longer emitted. A Panel view reports as the parent's detail action (`shared-file-system.shares.detail` or `shared-file-system.share_networks.detail`) with `panel` and `id` in `search`. From a share network, `shared-file-system.security_services.detail` is now emitted only by the top-level security-service page; the security-service Panel reports as `shared-file-system.share_networks.detail`.

"Insufficient Permissions" in the Shared File System scope is now an error `Status` instead of an info `Message`.
