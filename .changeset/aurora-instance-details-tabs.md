---
"@cobaltcore-dev/aurora": minor
---

Instances list: add a multi-value Flavor filter (`?flavor=`), placed between Power State and Availability Zone to match the table columns.

Instance details: show the instance's security groups and attached volumes, and organize addresses, security groups and attached volumes into tabs (`?tab=` search param). Addresses render one row per network, with floating IPs nested under their fixed IP. Security groups are resolved from the instance's Neutron ports and attached volume names via Cinder, through the new Compute-scope procedures `compute.getServerSecurityGroups` and `compute.getAttachedVolume` (scope-local lookups, so the Compute scope does not depend on the Network or Volume BFF); they link to the security group, port and volume details.
