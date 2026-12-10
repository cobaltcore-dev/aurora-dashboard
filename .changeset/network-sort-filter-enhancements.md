---
"@cobaltcore-dev/aurora": minor
---

Enhancements to the Networks, Routers, and Ports list pages.

**Networks**: added predefined tab filters (All / External Networks / Internal Networks), a Zone 2 External filter that syncs with the tabs, and an Admin State sort key.

**Routers**: added an External Network filter, extended sort options (external network name, external IPv4, external IPv6), and extended search to include the external network name and gateway IP.

**Ports**: fixed slow back-navigation by caching the loaded list for five minutes (TanStack Query); added Network and IPv6 Address sort keys; added a Network filter combinable with the existing Status filter.
