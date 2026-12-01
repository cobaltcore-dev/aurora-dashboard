---
"@cobaltcore-dev/aurora": patch
---

Shared File System: align list and detail views with the shared Name / ID pattern used in Compute, Network and Volumes:

- use the shared `NameIdCell` ("- -" when the name is empty, the full ID beneath with a copy icon revealed on hover);
- in the share's Snapshots sub-table, open the snapshot detail by clicking the row or "Show Details" in the row menu, with no link in the Name / ID cell;
- in the share network's Subnets sub-table, show Subnet ID, Availability Zone, CIDR, IP Version, Gateway and Network Type, and open a new subnet detail page (all subnet fields, with the Neutron network linked to the Networks scope) by clicking the row or "Show Details" in the row menu; the page reads the subnet from the share network, with no extra request;
- in the share network's Security Services sub-table, show the same columns as the Security Services list (Status, Name / ID, Type, DNS IP, Server, Created) and open the security service detail by clicking the row or "Show Details" in the row menu, with no link in the Name / ID cell;
- on the share and snapshot details, show Share Network, Source Snapshot and Source Share by name, linked to the resource, with the copyable ID beneath (as the volume snapshot's Source volume); while the name loads, when it can't be read or without permission, only the copyable ID is shown; links use the default text color with an underline on hover;
- on a snapshot opened from a share (its Snapshots tab or the share's Source Snapshot), open Source Share under that path, so the breadcrumb continues (Shares › my-share › my-snapshot › its-source-share); links on that page open the share's own addresses, with no further nesting;
- show Status as the first column in the Snapshots and Replicas sub-tables;
- put the item count ("Showing X of Y shares") and the last-updated time in the same toolbar as search and filters, hide the last-updated time while the list is refreshing, and use "Search..." as the search placeholder.
