---
"@cobaltcore-dev/aurora": patch
---

- Use "Show Details" consistently as the first row overflow-menu item across Compute (Instances) and Network (Networks) lists, matching the rest of the app.
- Fix section-heading colour in the Port and Router detail views in dark mode by using a raw `h2` (inheriting `text-theme-default`) instead of Juno `ContentHeading` (the lighter page-title colour), matching every other detail view.
- Standardise the main attribute block heading in detail views to "General &lt;Resource&gt; Data" (Flavors, Volumes, Snapshots, Networks, Ports, Routers, Floating IPs, Security Groups, Secrets, Containers, Orders), and add that heading where none existed (Volumes, Snapshots, Networks).
- Rename the Ports page to "Fixed IPs / Ports" consistently across the page header, browser tab, breadcrumb and project-overview card.
- Split the DataGrid header into separate Zone 2 and Zone 3 `DataGridToolbar`s on the Flavors, Instances, Networks, Ports, Routers, Floating IPs and Security Groups lists, so the divider line renders above the secondary (search/filter) row, matching the Key Manager / Images pattern.
