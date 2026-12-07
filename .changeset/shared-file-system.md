---
"@cobaltcore-dev/aurora": minor
---

Add the read-only Shared File System scope (Manila `sharev2`/`manilav2`) with Shares, Share Networks and Security Services tabs.

**BFF:**
- Add `sharedFileSystem` tRPC router with queries for shares, snapshots, replicas, share networks and security services
- Send `X-OpenStack-Manila-API-Version: 2.65` on every Manila call; parse responses tolerantly (pre-2.51 and post-2.51 share-network shapes)
- Check permissions server-side before every call, verify project ownership on detail reads, strip the security-service password

**Shares tab:**
- List with client-side search, attention-first status sort, filters (status, protocol, share type, availability zone, visibility), active-filter pills
- Share detail page with fields, capabilities, metadata, and Export Locations / Snapshots / Replicas sub-tabs

**Share Networks tab:**
- List with search and sort (name, subnet count, created)
- Detail page with Subnets and Security Services sub-tabs; subnet detail reads from parent (no extra request) and links to Neutron network

**Security Services tab:**
- List with search, sort and Type filter
- Detail page with all fields except password

**Navigation:**
- Scope root redirects to the first tab the user may list (Shares, Share Networks, Security Services), falling back to Shares; resources opened from a parent stay nested for breadcrumb continuity
- Cross-scope deep links (share → share network, snapshot → source share, subnet → Neutron network)
- Consistent Name/ID cells with copyable IDs, clickable rows and row menus in sub-tables
