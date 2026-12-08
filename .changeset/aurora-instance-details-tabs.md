---
"@cobaltcore-dev/aurora": minor
---

Instances list: add a multi-value Flavor filter (`?flavor=`), placed between Power State and Availability Zone to match the table columns.

Instance details: show the instance's security groups and attached volumes, and organize addresses, security groups and attached volumes into tabs (`?tab=` search param). Addresses render one row per network, with floating IPs nested under their fixed IP. Security groups are resolved from the instance's Neutron ports via the new `network.ports.listSecurityGroupsByDevice` procedure and link to their security group and port details; attached volume names are resolved via Cinder and link to the volume details.
