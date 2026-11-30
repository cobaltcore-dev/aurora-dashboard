---
"@cobaltcore-dev/aurora": patch
---

Shared File System: align list and detail views with the shared Name / ID pattern used in Compute, Network and Volumes:

- use the shared `NameIdCell` ("- -" when the name is empty, the full ID beneath with a copy icon revealed on hover);
- in the share's Snapshots and the share network's Security Services sub-tables, link only the name (or the ID line when the name is empty), with no clickable row and no row menu, as in the volume's snapshot sub-table;
- on the share and snapshot details, show Share Network, Source Snapshot and Source Share by name, linked to the resource, with the copyable ID beneath (as the volume snapshot's Source volume); while the name loads, when it can't be read or without permission, only the copyable ID is shown; links use the default text color with an underline on hover;
- show Status as the first column in the Snapshots and Replicas sub-tables;
- put the item count ("Showing X of Y shares") and the last-updated time in the same toolbar as search and filters, hide the last-updated time while the list is refreshing, and use "Search..." as the search placeholder.
