---
"@cobaltcore-dev/aurora": minor
---

Shared File System: share snapshots (including a share's source snapshot), share-network subnets and share servers now open in a side Panel on their parent detail page instead of a page of their own. The state lives in the URL (`?panel=<kind>&id=<id>`, next to `tab`), so an opened Panel can still be shared and reloaded, and Back closes it. Opening a Panel moves focus into it and closing it returns focus to the previous element.

**Breaking:** the former leaf addresses are removed, without redirects: `…/shares/$shareId/snapshots/$snapshotId`, `…/shares/$shareId/source-snapshot/$snapshotId` (and their `/source-share/…` children), `…/subnets/$subnetId` and `…/share-servers/$shareServerId` (under both `share-networks/$shareNetworkId` and `shares/$shareId/share-network/$shareNetworkId`). Old links now hit the router's not-found handling.

**Analytics:** the router actions `shared-file-system.snapshots.detail`, `shared-file-system.share_network_subnets.detail` and `shared-file-system.share_servers.detail` are no longer emitted. A Panel view reports as the parent's detail action (`shared-file-system.shares.detail` or `shared-file-system.share_networks.detail`) with `panel` and `id` in `search`.
