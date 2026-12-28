# @cobaltcore-dev/aurora

## 2.7.0

### Minor Changes

- 5018e54: Instances list: add a multi-value Flavor filter (`?flavor=`), placed between Power State and Availability Zone to match the table columns.

  Instance details: show the instance's security groups and attached volumes, and organize addresses, security groups and attached volumes into tabs (`?tab=` search param). Addresses render one row per network, with floating IPs nested under their fixed IP. Security groups are resolved from the instance's Neutron ports and attached volume names via Cinder, through the new Compute-scope procedures `compute.getServerSecurityGroups` and `compute.getAttachedVolume` (scope-local lookups, so the Compute scope does not depend on the Network or Volume BFF); they link to the security group, port and volume details.

- e2b0038: Enhancements to the Networks, Routers, and Ports list pages.

  **Networks**: added predefined tab filters (All / External Networks / Internal Networks), a Zone 2 External filter that syncs with the tabs, and an Admin State sort key.

  **Routers**: added an External Network filter, extended sort options (external network name, external IPv4, external IPv6), and extended search to include the external network name and gateway IP.

  **Ports**: fixed slow back-navigation by caching the loaded list for five minutes (TanStack Query); added Network and IPv6 Address sort keys; added a Network filter combinable with the existing Status filter.

- 75eb448: - Page headers on detail and child pages show the immediate parent page before the title, e.g. `Instances / my-server` or `Key Manager / Secrets`; clicking the parent navigates one level up
  - Child list pages of Volumes, Key Manager and Shared File System are titled by their own name, e.g. `Snapshots`, `Secrets` or `Shares`
  - Unnamed images and security groups show their ID in the breadcrumb
- fab0588: **Ports**: added IPv4 Address sort key to the Ports list (sorts by the first IPv4 fixed IP, blank entries sort first).
- 832a15f: Shared File System: share snapshots (including a share's source snapshot), share-network subnets, share servers and security services opened from a share network now open in a side Panel on their parent detail page instead of a page of their own. The state lives in the URL (`?panel=<kind>&id=<id>`, next to `tab`; a security service from a share network is `?tab=security-services&panel=security-service&id=<id>`), so an opened Panel can still be shared and reloaded, and Back closes it. Every Shared File System Panel is 50% of the screen width and shows its fields in one column without a "General … Data" heading (a product decision that departs from guardrails DETAIL-2; the top-level security-service page keeps its heading and two columns).

  **Breaking:** the former leaf addresses are removed, without redirects: `…/shares/$shareId/snapshots/$snapshotId`, `…/shares/$shareId/source-snapshot/$snapshotId` (and their `/source-share/…` children), `…/subnets/$subnetId` and `…/share-servers/$shareServerId` (under both `share-networks/$shareNetworkId` and `shares/$shareId/share-network/$shareNetworkId`), and `…/share-networks/$shareNetworkId/security-services/$securityServiceId` and `…/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId` (with their `security-services/` index redirects). Old links now hit the router's not-found handling.

  **Analytics:** the router actions `shared-file-system.snapshots.detail`, `shared-file-system.share_network_subnets.detail` and `shared-file-system.share_servers.detail` are no longer emitted. A Panel view reports as the parent's detail action (`shared-file-system.shares.detail` or `shared-file-system.share_networks.detail`) with `panel` and `id` in `search`. From a share network, `shared-file-system.security_services.detail` is now emitted only by the top-level security-service page; the security-service Panel reports as `shared-file-system.share_networks.detail`.

  "Insufficient Permissions" in the Shared File System scope is now an error `Status` instead of an info `Message`.

- e345336: Shared File System: the share-network detail now shows the Neutron network and subnet as name + ID in the Subnets sub-table and on the subnet detail page. The BFF `getShareNetworkById` resolves the names best effort with one batched Neutron lookup per resource type, and falls back to the ID when a lookup fails or the network is not visible. The first sub-table column is renamed from "Subnet ID" to "Share Network Subnet ID". A new `sharedFileSystem.revealSecurityServicePassword` mutation, with the same permission and ownership checks as `getSecurityServiceById`, backs a concealed Reveal / Hide Password field on the security-service detail; the password is fetched only on Reveal and is never part of the list or detail responses.

  The share-network detail gets a Share Servers tab and a share-server detail page. The new BFF procedures `sharedFileSystem.listShareServers` and `sharedFileSystem.getShareServerById` check that the server belongs to the current project. There are new permissions `shared-file-system:share_servers:list`, `shared-file-system:share_servers:read` and `shared-file-system:share_servers:details` (policy keys `share_server:index`, `share_server:show` and `share_server:details`). The `backend_details` field is returned only when the caller has the `details` permission (admin-only by default); otherwise it is stripped. Consumers with their own `shared-file-system.json` must add the three keys, or the tab shows "Insufficient Permissions" / Backend Details section is hidden.

- 1fbfc25: - Volumes, Key Manager and Shared File System list tabs moved into the side navigation as child pages
  - Clicking a parent label in the side navigation opens its page and expands its children; the chevron only expands or collapses them
  - Shared File System now always opens on Shares

### Patch Changes

- ca4d98b: Bump `@cloudoperators/juno-ui-components` from 9.7.2 to 9.12.0. The dependency is bundled into the published client build, but the range is purely additive (new opt-in props and a `TooltipTrigger` className fix) with no breaking changes, so Aurora's public API and rendering behavior are unchanged. This version also exports the `ux-docs` Intent skill, which Aurora developers can now consume for monorepo UX/UI guidance.
- 681aaad: - Top-align instance address, security group and attached volume tables.
  - Use normal-weight address content and neutral IP links with an underline on hover.
  - Replace IP copy controls with links to floating IP or port details.
  - Show plain IP text when a crosslink cannot be resolved, without warnings or retry controls.
  - Preserve page scroll position when switching instance detail tabs.
- 7ed8c13: Align the Key Manager UI with the Aurora guardrails: add a Delete action to the secret, container, and order detail views (permission-gated, returns to the list on success); drop the internal `jn:` utility-class prefix from list and create-modal components; use the shared `SortInput` for the secrets sort control; and remove the warning banner from the destructive Delete Order confirmation, folding its pending-order caution into the body text.
- 13c712b: Apply the remaining Aurora guardrails fixes to the Key Manager plugin: reduce list page size to 30 with a single consistent pagination variant, use a Stack for the pagination wrapper, handle the empty-page step-back in the delete flow instead of an effect, render the container detail as a single-column description list, migrate the create secret/container/order modals to @tanstack/react-form with Zod validation and disabled inputs during submit, and replace the single-item overflow menu on the detail pages with a direct Delete button.
- 6434993: - Add 10rem of bottom padding to project page content beside the side navigation.
  - Render the parent page link and slash in page headings at normal weight, keeping the current page title bold.
  - Keep volume and snapshot error retry buttons compact within the standard Status action area.
  - Update transitive semver dependencies to patched versions to address a regular-expression denial-of-service vulnerability.
- 62662f2: Remove internal hostnames, environment/region identifiers, domain names, and personnel identifiers from code comments, tests, and documentation, replacing them with neutral placeholders. No public API or runtime behavior change.
- 4055ef6: Replace Select with ComboBox in AddRuleModal for Rule Type and Remote Security Group fields to enable search/filtering
- f4d06c6: - Raise Vite and Zod minimum versions and align Fastify with the patched dashboard version.
  - Update parse5 and entities in the lockfile and allow the parse5 security release through the minimum-release-age policy.
- dcf1b25: - Add All and Available presets to the volumes list.
  - Adjust volume and snapshot filter widths, order filter fields by table columns with extra fields alphabetically last, and sort status options alphabetically.
  - Resolve attached server names through a Volume-local Nova lookup in volume details with an ID fallback, and document its request cost and caching.
  - Remove the unused Compute server-name lookup introduced for volume attachments.

## 2.6.0

### Minor Changes

- cb78157: Add SSH Key Pairs service under Compute: a list view with name, fingerprint and type columns, and a detail page showing all key metadata including the public key. Accessible at `/compute/ssh-key-pairs`, guarded by Nova availability, and permission-aware (shows an access-denied state when the user lacks `keypairs:list`).
- 95ad1a5: Add the read-only Shared File System scope (Manila `sharev2`/`manilav2`) with Shares, Share Networks and Security Services tabs.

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

- 0f2fc73: - Add read-only volume and snapshot lists with search, filtering, sorting, and resource detail views
  - Show volume metadata, attachments, source relationships, and scoped snapshots with independent permission checks
  - Link resolved source-volume names and attached instances, and keep IDs copyable in detail views only
  - Return through browser history from instance error pages, with an Instances fallback for direct entry
  - Use extra-small Clear all buttons beside active filter pills
  - Group Volumes under Storage and omit fetch timestamps from volume and snapshot lists
- b08f0b4: - Add the catalog- and permission-gated Volumes scope with a Volumes/Snapshots tab scaffold
  - Add project-scoped Cinder volume and snapshot read queries, complete pagination, and scoped snapshot filtering
  - Keep Cinder permissions independent and fail closed when block storage policy configuration is missing
  - Verify detail ownership for all roles and gate each route on its own read capability
  - Resolve usable project-scoped v3 endpoints before exposing the Volumes scope
  - Use Aurora's shared route errors and inline loading and access-denied states
  - Align Cinder read policy defaults with Queens and check the detailed-list policy for Instances

### Patch Changes

- 56482da: - Apply the "Name / ID" column pattern consistently across Compute (Images, Flavors, Instances), Network (Networks, Ports, Routers, Security Groups, Subnets) and their detail sub-tables: the name on top (or "- -" when empty) with the ID beneath as a subdued copy affordance, extracted into a shared `NameIdCell`.
  - Cross-link the name (or the ID when the name is empty) to the related resource's detail page in network sub-tables; the ID copy icon reveals on hover over the whole line.
  - Title-case the "Sort By" and "Filter By" toolbar labels; use "Search…" as the search placeholder in network list views.
  - Instances: show the instance status in the list with the power state as a hover tooltip, and surface Nova's fault reason in an error tooltip (list) and an error message with expandable details (detail view).
  - Images: move item count and last-updated info into the DataGrid header's state zone and render the member-status filters as button tabs.
  - Reorder the Network side-navigation (Networks, Routers, Fixed IPs / Ports, Floating IPs, Security Groups) and default the Networks detail view to the Subnets tab.
  - Volumes/Snapshots: link only the name (not the whole row) when it cross-links, keep the ID copyable, and show the source volume as a copyable, linked Name / ID.
- f1e6c16: - Use "Show Details" consistently as the first row overflow-menu item across Compute (Instances) and Network (Networks) lists, matching the rest of the app.
  - Fix section-heading colour in the Port and Router detail views in dark mode by using a raw `h2` (inheriting `text-theme-default`) instead of Juno `ContentHeading` (the lighter page-title colour), matching every other detail view.
  - Standardise the main attribute block heading in detail views to "General &lt;Resource&gt; Data" (Flavors, Volumes, Snapshots, Networks, Ports, Routers, Floating IPs, Security Groups, Secrets, Containers, Orders), and add that heading where none existed (Volumes, Snapshots, Networks).
  - Rename the Ports page to "Fixed IPs / Ports" consistently across the page header, browser tab, breadcrumb and project-overview card.
  - Split the DataGrid header into separate Zone 2 and Zone 3 `DataGridToolbar`s on the Flavors, Instances, Networks, Ports, Routers, Floating IPs and Security Groups lists, so the divider line renders above the secondary (search/filter) row, matching the Key Manager / Images pattern.
- 0062e40: - Use Search… in Flavors, Volumes, Snapshots, and Instances. Expand Flavors and Volumes search to resource fields without dedicated filters.
  - Show - - for missing flavor values while preserving real zero and false values.
  - Replace deprecated image list tab components without changing the existing tabs.
  - Allow native text selection and copying for attachment IDs in volume details.
- fba0a12: - Show snapshot types and add Type filtering across all Images tabs using image type and block device snapshot markers
  - Load all shared-image pages before filtering Accepted and Suggested images
  - Limit shared-image membership lookups to ten concurrent requests to reduce throttling
  - Capitalize the Images and Snapshot type labels
  - Allow both Type pills; no selection or both selections shows all types without an All pill
- 7d92b2e: Update the minimum @fastify/static version to 10.1.12 and refresh dependencies to resolve security advisories.
- 91e9671: Swift object storage — permission-gating for container and object actions:

  - **Container actions**: Gate _Manage Access_, _Configure Versioning_, _Configure Static Website_, _Empty Container_, and _Delete Container_ menu items on the corresponding permissions; always render _Edit/Preview Metadata_ but show it as _Preview Metadata_ when the user lacks update permission.
  - **Object actions**: Gate _Share URL_, _Edit/Preview Metadata_, _Copy_, _Move/Rename_, _Schedule Deletion_, and _Delete_ row menu items on the corresponding permissions; always render the metadata item, labelling it _Preview Metadata_ when update is unavailable; gate _Upload Object_, _Create Folder_, and bulk _Actions_ toolbar controls.
  - **Metadata preview mode**: Opening a metadata modal without update permission shows a read-only view — title changes to _Preview … Metadata_, quota fields are replaced by a description list, all inputs are locked, _Add Property_ and per-row _Edit/Delete_ controls are hidden, and the footer shows a single _Close_ button.
  - **Fail-closed**: All gated controls are hidden while permissions are loading or on error.

- 07b3a0e: Swift object storage — second go-live gate UX fixes (input validation, modal polish, action menus):

  - **Input validation**: Add `helptext` constraints, `onBlur` validation, and disabled confirm-button while errors are active to `CreateContainerModal`, `CreateFolderModal`, `EditContainerMetadataModal` (quota fields), `MoveRenameObjectModal`, and `GenerateTempUrlModal` (custom duration field).
  - **Copy / Move modals**: Increase modal size, improve description and spacing, show files alongside folders in the destination browser, clarify folder browser label.
  - **Container header**: Add _Configure Versioning_ and _Configure Static Website_ actions to the container header action menu, extracted into dedicated modals.
  - **Container metadata modal**: Improve layout, add copy button for the public URL, replace inline error paragraphs with a `Status` progress indicator.
  - **Object modals**: Add object summary description lists to `DeleteObjectModal`, `ScheduleObjectDeletionModal`, and `GenerateTempUrlModal`; move deletion scheduling to a dedicated modal; replace read-only `TextInput`s with `DescriptionList`.
  - **Action menus**: Single divider before _Delete Object_ in the object row menu; divider before _Delete Container_ in container action menus.
  - **Error routing**: Route submit errors from Swift modals to the toast system; keep load errors inline.
  - **Spacing**: Consistent bottom spacing across all Swift modals.
  - **Network status**: Render network and port status values via the shared `StatusLabel` component.

- 617048d: - Show volume attachments and snapshots as sections instead of tabs, hiding empty metadata and relationships while retaining loading and error feedback
  - Match volume and snapshot section spacing to flavor details without custom heading styles
  - Wait for initial snapshot results before revealing volume details so empty sections do not briefly flash
  - Omit copy controls for linked resources while keeping unlinked detail IDs copyable
  - Remove the count bar from volume and snapshot lists
- c0d4d4f: - Place Volumes and Snapshots tabs below the page title and keep them visible during loading.
  - Show item counts and the last successful fetch time only after data loads, preserving the timestamp during background refreshes.
  - Paginate volume and snapshot lists at 30 items per page, keeping filtering, sorting and total counts across the full collection.

## 2.5.0

### Minor Changes

- 7e7f705: Add Neutron Networks management (BFF and read-only UI)

  - Add `network.networks` tRPC BFF: `list` (the project's own networks and the networks shared with it, merged by ID and returned in full), `getById`, `create`, `update`, `delete`, `setTags`, `listSubnets` and `listPorts`
  - `list`, `listSubnets` and `listPorts` follow Neutron's pagination links so the full collection is returned even when `pagination_max_limit` is configured
  - Map network-specific Neutron errors (e.g. ports still in use on delete, sharing still in use, admin-only attributes, quota exceeded) to clear messages
  - Add a "Networks" entry under Network in the side navigation and a "Networks" card on the project overview; both require `networks` in `enabledServices`
  - Add a Networks list view (Status, Name / ID, Admin State, Subnets, Shared, External) whose search (name and ID), status/shared/external filters and sorting all run client-side over a single list response (no pagination); the subnet count comes from each network's embedded `subnets` array; status values are displayed in title case (e.g. "Active")
  - Add a network details view with copy-to-clipboard for IDs, a Subnets tab, a Ports tab and a Routers tab
  - Ports tab: lists all ports on the network (ID, Status, Admin State, Fixed IPs, MAC Address, Device Owner, Attached Device)
  - Routers tab: derives the set of attached routers from `network:router_interface` ports (deduplicated); each router ID deep-links to the router detail view (with a copy affordance beside it) when the Routers scope is available in the catalog, and degrades to a plain copy affordance otherwise

### Patch Changes

- d91f83e: - Guard service-extension routes so a disabled extension cannot be reached by navigating directly to its URL
  - The `/projects/$projectId/services/$serviceType` route now enforces the same visibility rules the side nav and project home page use: it honors the `enabledServices` allow list and `deniedServices` deny list, and verifies the extension's `serviceType`/`serviceName` against the project's OpenStack catalog
  - A disabled or catalog-absent extension redirects to the project home page; an unknown `serviceType` continues to return not-found
- 27a532b: - Remove the image column from the Instances list; image name and id are shown on the instance detail view only
- 839fa7b: Key Manager UX improvements — validation, labels, and empty-state polish

  - Add live character counters and `maxLength` to all limited text fields in Create Secret, Create Container, and Create Order modals (255 chars for name/algorithm/mode, 10,000 bytes for payload)
  - Show validation error immediately on input when a field reaches its limit and disable the Create button while any error is present
  - Add `min=1` validation to the Bit Length field in Create Secret modal
  - Convert Payload Content Type in Create Order modal from a free text field to a Select with fixed options, hidden for the `asymmetric` order type
  - Rename secrets list column headers to "Type" (secret type) and "Payload Content Type" (content type)
  - Add a Created column to the secrets list and rename the sort label from "Created At" to "Created"
  - Replace the `unnamed` placeholder with `"- -"` across all Key Manager list rows and the Container detail view
  - Remove "Optional." prefix from name field helptext in Create Container and Create Order modals
  - Move the container type description into the Type Select's `helptext`

- a7f6f43: - Make `private_key_passphrase` optional when creating an RSA container (Barbican requires only `private_key` and `public_key`)
  - Show a warning in the Delete Order modal when the order is still in PENDING state to prevent orphaned Barbican resources
  - Make secret-ref rows in the Container detail view clickable, navigating directly to the secret detail page
  - Hide the Mode field in the Create Order modal for asymmetric key type, where it has no effect
  - Add a Download button to the Secret payload section, writing the payload as a `.txt`, `.pem`, or `.bin` file based on its content type
- b3547d8: Floating IP fixes and improvements for second go-live

  - Gate the floating IP list-row actions by permission, mirroring the details page: Edit Description, Attach, Detach and Release are hidden when the user lacks the matching permission, so a view-only user is left with just "Show Details"
  - Connect the DNS Domain and DNS Name fields: entering one requires the other, validated live so the Allocate button reflects the error immediately
  - Validate the DNS Name as a single hostname label (letters, digits and hyphens, not leading/trailing), with error precedence of required → format → length, and a clearer helptext explaining it is combined with the DNS domain to form the full record
  - Add a "None" option to the DNS Domain select so the selection can be cleared back to the placeholder
  - Disable the Allocate button whenever any field (required or optional) has a validation error, or while a server error from a previous attempt is present
  - Let the user clear a failed-allocation server error by editing any field, instead of only by closing the modal (which lost their input)
  - Surface Neutron's own reason on a failed allocation (400) instead of a generic message, so the user sees why the request was rejected
  - Show the floating IP status as plain text in Title Case (Active / Down / Error) and remove the status icons in the list and details views
  - Use a consistent `- -` empty-state placeholder (replacing the em dash) across the details view
  - Refine field wording: shorten the list search placeholder to "Search…", and update help text, validation messages and field placeholders
  - Give the Description textarea a visible label
  - Keep the page title as a single top-level `h1` on the floating IP service and stop embedding the resource instance name in the modal title
  - Expose `createPermissionRouter` and its `ServicePolicyConfig`, `PolicyMapping` and `EngineDef` types from `@cobaltcore-dev/aurora/server` for package consumers

- 4a09880: - Add a read-only Instances section under Compute for listing and inspecting Nova servers
  - Instances list with a Power State column, filters for power state and availability zone, and a free-text search that matches name, id, flavor, image id, created and IP
  - Instance detail view with a two-column layout, metadata, tags in the general data, and a per-network Addresses sub-section
  - Link the flavor name to the flavor detail, and resolve the image name to a link to the image detail; in the list, when the image is not accessible in the project the column shows "- -" instead of a dead link. The detail view shows the image name (linked when resolvable) and the raw image id (copyable) as separate rows. Add an Instances landing-page card. The Metadata section is hidden when the instance has no metadata
  - Show "Booted from volume" for volume-booted instances instead of an empty image id
  - Capture Nova namespaced address keys (MAC, type), request a supported servers microversion (never above the deployment max), and follow servers_links pagination; surface Nova errors and truncated/invalid responses instead of a misleading empty list
  - Gate the Instances nav entry and routes on the compute/nova service catalog
- a49163c: Resolve Dependabot security advisories via pnpm overrides:
  - glob: force patched >=14.0.2 (fixes AbortSignal cancellation bypass allowing post-timeout filesystem traversal, GHSA-3g3m-2fjr-6pw4), pulled in transitively through @fastify/static
  - minimatch: force patched >=11.0.1 (fixes potential denial of service via globparts amplification, GHSA-g3hv-75wg-m249)
- f60d56b: - Security Group detail tabs use Juno `TabBar`/`TabBarItem` instead of the deprecated `TabNavigation`.
  - Security Groups list, Rules and RBAC Policies empty states use title-case titles and distinguish "no data" from "no search/filter matches".
  - The Security Groups list, Rules and RBAC Policies searches show a generic "Search..." placeholder.
  - The Delete Security Group modal names the group in its body instead of its title.
  - Name and description errors in the Create/Edit Security Group and Add Rule modals appear as soon as they disable the confirm button; Edit can't be saved without changes.
  - Empty values in Security Groups (General Information, the rules table and the list) show the shared "- -" placeholder instead of "—".
  - The Add Rule modal shows Direction, Protocol, Port Range and ICMP as titled sections and groups the remote type, the remote CIDR / Security Group and IP Version under one "Remote" section, with a divider before Description.
- adba9d7: - Normalize the casing of the Instances Power State and Images Status labels so both read as "Running" / "Active" instead of "RUNNING" / "active" (new shared StatusLabel component)

## 2.4.0

### Minor Changes

- 02b7171: Add the OpenStack Key Manager (Barbican) plugin: list, view, create and delete for Secrets, Containers and Orders, with server-side policy enforcement on every operation. The create modals mirror Barbican's type-driven forms — the secret payload content type is derived from the secret type (with base64 encoding handling), order algorithm/bit-length/mode options depend on the chosen algorithm, and container secret fields are filtered by secret type per container type (generic/rsa/certificate). Create and delete now surface success toasts, surface Barbican's own error description on failure, distinguish "no matches" from "no data" empty states, keep list search from refetching on every keystroke, and disable the modal close button while a mutation is in flight.
- 599479d: Add Neutron Ports management (BFF and read-only UI)

  - Add `network.ports` tRPC BFF: `list` (current project, optionally scoped to one network via `network_id`, with search), `getById`, `create`, `update`, `delete`
  - Resolve network, subnet and security group names with batched best-effort lookups that fall back to IDs, and add the IP version of every fixed IP
  - Map port-specific Neutron errors (e.g. IP or MAC address already in use, port owned by a router, quota exceeded) to clear messages
  - Add a "Ports" entry under Network in the side navigation and a "Ports" card on the project overview; both require `ports` in `enabledServices`
  - Add a Ports list view (Status, Name / ID, Description, Network, Fixed IPs, Device Owner) with search, sorting and pagination; the list can be reused for a single network, which hides the Network column
  - Add a port details view with copy-to-clipboard for IDs, IP addresses and the MAC address
  - Show the port and router status as plain text in the first column of the list views
  - Add a Status filter to the Ports and Routers lists (kept in the URL as `?status=`, shown as a removable pill); Ports filters client-side, Routers via the BFF `status` parameter
  - On an expired session (401), the Ports and Routers list and details views redirect to sign-in and return to the page after authentication; unexpected errors show a generic message instead of the raw backend text
  - Keep the active tab of the router details view in the URL (`?tab=`), so it is preserved on reload and when sharing a link

### Patch Changes

- c27fded: - Align Images list sort and filter options with table column order
  - Consistent empty-value representation ("- -") in Image detail and metadata lists
  - Use Juno ProgressBar for image upload progress
  - Refresh image data after metadata edits so reopening the modal shows current values
  - Validate Edit Image fields on input, disabling Save until corrected
  - Treat empty optional number fields as valid in Edit Image, matching Create
  - Reduce Images list pagination to 30 items per page
  - Show a friendly "Access Denied" message when listing images returns a 403
  - Show a success toast after deleting an image from its detail page
  - Refetch the Images list after a rename so search reflects the new name
- 948bd2a: Use the Juno Label component (with required indicator) for the Create Image modal's file upload field so its accessible name and required semantics match the other form fields. Added line breaks between the sentences in the image list empty-state messages. Image table cells now use the new DataGrid `textContain` prop for overflow handling (truncate the name, break long IDs). Bumped juno-ui-components to 9.7.2.
- 939da88: - Image Protected filter now shows Yes/No labels in the dropdown and selected-filter pills instead of raw true/false, matching the list column.
  - Removed the non-functional "Go to Home" action button from error states; the working "Go to Project Home" button is kept where a project is in scope.
- 8cd09bf: Resolve Dependabot security advisories via dependency bumps and pnpm overrides:
  - zod: force patched >=4.6.6 (fixes memory exhaustion via oversized constrained collections, GHSA-mrhx-c7xc-m3w5)
  - undici: force patched >=7.30.1 and >=8.12.2 (fixes DoS via excessive content-encodings, EventSource unbounded memory, and SRI bypass)
  - fast-uri: force patched >=3.1.9 / >=4.2.3 (fixes scheme spoofing, host confusion, scheme injection, path equivalence)
  - vite: force patched >=8.2.4 (fixes dev-server fs allow-list bypasses)
  - @vitest/mocker: force patched >=4.1.12 (fixes code injection and Windows backslash traversal in manual mock registration)
  - fastify: force patched 5.12.6 (fixes header validation bypass via case-sensitive propertyNames)
- d2ee935: Restore the `@fastify/static@<10.1.2` pnpm override. Without it, `@fastify/vite` pulls in `@fastify/static@9.3.0`, which is affected by two advisories:
  - GHSA (route guard bypass via non-leading `..` / `%2E%2E` path segments, `<=10.1.0`)
  - GHSA (authorization bypass via non-canonical URL paths, `<=10.1.1`)

  The override forces the patched `10.1.2`. These are dev-dependency (`@fastify/vite`) vulnerabilities, so `pnpm audit --prod` did not surface them.

## 2.3.0

### Minor Changes

- c65b36d: Consume TanStack Intent skills published by `@cloudoperators/juno-ui-components` (bumped to 9.7.1). Set up Intent as a consumer at the monorepo root: `@tanstack/intent` dev dependency, an `intent.skills` allowlist, and skill-loading guidance in `AGENTS.md`.

  Also fix `routeTree.gen.ts` not being generated on `pnpm run dev` by adding the TanStack Router plugin to the dashboard's Vite config and inlining the `network/routers/$routerId` route id as a string literal (the generator rejects a variable).

### Patch Changes

- a21ba3e: Fix image sharing validation - remove blocking Keystone check
- a21ba3e: - Exclude pending/rejected shared images from All Images view
  - Show permission-based restrictions in bulk action modals
  - Validate project existence when sharing images
  - Add 255-char limit to image names (create + update)
  - Enable direct page navigation (e.g. `?page=6`)
  - Disable bulk actions button when no items selected
  - Add context-specific empty state messages
  - Use default text color and size for restriction notices in bulk action modals
  - Show a "- -" placeholder for empty values in detail views
  - Explain why reserved/read-only metadata cannot be edited instead of showing a generic error
  - Keep Create Image disabled while any field (including optional) has a validation error
  - Reject scientific notation (e.g. `1e5`) in Min Disk / Min RAM; allow only digits 0-9 and treat empty as 0
  - Clarify sharing error: a project may just not be found (sharing to projects you can't access is allowed)
  - Show the images list loading indicator as a full-width grid row
  - Fall empty names back to "- -" in image action modals (ID is shown separately)
  - Replace remaining "N/A" placeholders with "- -" across image rows, details, and modals
  - Use theme tokens instead of raw palette colors in the Create Image modal (dark-mode safe)
  - Reorder Create Image fields so Disk/Container Format sit with the file, grouping required fields
  - Use the Status component for the empty state in Manage Image Access
  - Use a neutral Juno Box with a close (X) button for the selected image file (no success icon or colors)

## 2.2.0

### Minor Changes

- b4b47df: feat(config): add per-domain app configuration support

  Consumers can now pass a typed `appConfig` to `createServer` to tailor the app per home domain. The BFF resolves it (base layer plus cascading `overrides` matched against the user's domain) and serves it via the public `appConfig.get` procedure, also exposing the merged result on `ctx.appConfig` for custom procedures.

  - New exports: `AuroraAppConfig` and related types (`Visibility`, `VisibilityDelta`, `ServiceConfig`, ...), `resolveAppConfig`, `auroraAppConfigSchema` (a Zod schema factory for validating externally-loaded config, e.g. from a mounted ConfigMap), `SLOT_NAMES` (server); `AppConfigProvider`, `useAppConfig`, `useFeature`, `useIsAppConfigLoading` (client).
  - `services` and `slots` each take a `Visibility` rule that declares the posture explicitly: `{ mode: "allowlist", allow: [...] }` shows only the listed keys, `{ mode: "denylist", deny: [...] }` shows everything except the listed keys. Omit for default-open. Switching posture is a one-field edit.
  - `serviceSettings`, `slotSettings`, and `features` carry per-service, per-slot, and app-wide data respectively, fully decoupled from visibility.
  - `overrides` adjust membership per domain via `enable`/`disable` deltas (never posture): `enable` shows a key, `disable` hides it; settings and features deep-merge.
  - Fully optional and backwards compatible: with no `appConfig`, Aurora keeps its default-open behavior.
  - Removes the unused `projectOverviewBanner` slot from the `Slots` type and its render site. No consumer registered it.

- c084f6a: Added a "Manage Credentials" modal for Ceph S3 Object Storage, reachable from the bucket list's "More Actions" menu, the "Setup Required" empty state and the "S3 Authentication Failed" screen. It lists the user's EC2 access keys in the project, reveals a key's secret on demand, creates and deletes keys, and shows the S3 endpoint and region.

  - New procedure `storage.ceph.ec2Credentials.reveal`; `storage.ceph.containers.status` now also returns `endpoint` and `region`.
  - `storage.ceph.ec2Credentials.create` no longer returns `secret`; read it through `reveal`.
  - New permission key `storage:credentials:delete`. Operators with a custom `storage.json` should add `"storage:credential_delete": "rule:storage_viewer"`, otherwise the delete action stays hidden.
  - `canUser` resolves a rule missing from the policy file to `false` for that key only, instead of failing the whole batch.
  - When a user holds several keys, Ceph requests are signed with the same one every time (lowest credential id).

- ca33c01: Add Neutron Routers management (BFF and read-only UI)

  - Add `network.routers` tRPC BFF:
    - Read: `list`, `getById`, `listInterfaces`, `listExtensions`
    - Write: `create`, `update`, `delete`
    - Gateway: `setGateway`, `clearGateway`
    - Interfaces: `addInterface`, `removeInterface`
  - Enrich routers with external network, external subnet and private network names, and with the routers' private networks, using batched best-effort lookups that fall back to IDs
  - Map router-specific Neutron errors (e.g. router still has interfaces, quota exceeded) to clear messages
  - Add a "Routers" entry under Network in the side navigation and a "Routers" card on the project overview
  - Add a Routers list view (Name, External Network, External Subnet, Private Network, Status) with search, sorting and pagination; only the router ID is shown in the list
  - Add a router details view with an overview and External Networks / Internal Networks tabs

- 3a2489e: Added comprehensive help hints and validation to all Security Groups form inputs (Create/Edit Security Group, Add Rule, Share Security Group). Every input now shows validation rules and what empty values mean. Fixed issues found during Elektra cross-check: empty Remote Security Group now required, IPv6 CIDR rules work correctly, current group can be selected as remote, failed creates keep the modal open, error toasts removed (errors shown only in modals), default group Edit/Delete hidden, and added Remote column to rules table showing CIDR, group name, or "Any".

### Patch Changes

- a020808: Resolve security advisories via pnpm overrides:
  - seroval / seroval-plugins: force patched 1.6.3 (fixes fromJSON thenable assimilation and related type confusion)
  - source-map-js: force patched 1.2.2 (fixes event-loop DoS via indexed source-map section offsets)
  - fastify: force patched 5.12.5 (fixes multiple advisories)
  - @fastify/busboy: force patched 3.2.2
  - brace-expansion: force patched 1.1.21 / 5.0.12 (fixes ReDoS)
  - shell-quote: force patched 1.11.0 (fixes quote() command injection via line terminator)
- ee58286: Improved Security Groups detail page layout and component structure. Enhanced `TwoColumnDescriptionList` with flexible column sizing and proper text truncation. Replaced custom tab buttons with Juno's `TabNavigation` component for consistency. Added fallback logic to prevent showing empty RBAC tab when permissions change. Reordered Basic Info fields to show Name first and added "General Information" heading.

## 2.1.1

### Patch Changes

- c0cee59: Improve image management UX with accessibility and consistency fixes

  - Move "Manage Access" from tab navigation to overflow menu for better consistency with list view
  - Reorder ImageMembersTable columns to match logical flow: Status, Project ID, Image ID, Actions
  - Add member sorting: pending first, then accepted, then rejected, alphabetically within groups
  - Remove redundant Accept/Reject actions from overflow menu (already in SharedImageBox)
  - Add Reject button for accepted shared images in SharedImageBox
  - Remove all placeholder text from image forms for cleaner UI
  - Improve overflow menu item order to match list view pattern
  - Show "Show Details" first, then Accept/Reject for external shared images
  - Don't show Accept/Reject for own images accidentally shared back to owner
  - Remove header actions for external shared images (buttons already in SharedImageBox)
  - Remove status colors in Manage Access modal
  - Change Metadata section to use standard DescriptionList instead of two-column layout

- bf1e354: - Change button variants from primary to default in Images modals (Add Property, Add Project Access, Add tag buttons)
  - Fix EditImageDetailsModal not closing after save by awaiting onSave promise
  - Make image upload cancellable: the footer "Cancel Upload" button aborts the in-flight upload, deletes the orphaned image, and closes the modal; the "Create Image" button is hidden during upload
  - Reorder overflow menu items (bulk actions, single image row, detail page hamburger)
  - Add separator after "Edit Metadata" in Images list hamburger menu
  - Rename menu items to "Activate Image"/"Deactivate Image" and "Delete Image"
  - Reorder menu: "Deactivate Image" now appears after "Manage Access" or "Set to Shared"
  - Rework Edit Metadata modal to match Flavors: each add/edit/delete persists immediately via the tRPC client, no Save Changes button, no full-service reload during edits, queries refresh only on close
  - New metadata entries appear on top, existing entries sorted A–Z
  - Fix input field width in Edit Metadata modal to use full available space
  - Rename "Sharing Details" tab to "Manage Access"
  - Fix Add Project Access failing with validation error - pass currentProjectId to SharingDetailsTab
  - Change section headings from ContentHeading to h2 in Images and Flavors detail views
  - Fix image detail-page more-actions menu: order "Deactivate Image" after "Set to Shared", and never show the menu trigger for an empty menu. "Manage Access" is not in this menu — the detail page exposes it as a dedicated tab
  - Keep "Show Details" available for owned images regardless of update permission (gate only mutation actions)
  - Use RFC 6902 `add`+`remove` (not `replace`) when renaming a metadata key
  - Reset the upload-cancel flag after each create so a later failure is not mistaken for a cancellation, and clean up the orphaned image only after the aborted upload settles (surfacing cleanup failures)
  - Move image metadata toast copy into ImageToastNotifications helpers
  - Preserve owner-gated controls (Edit Details, Manage Access tab) after changing visibility by merging the update response into the cached image instead of replacing it
  - Classify "shared with me" consistently in the image list and detail view via server-side member status (pending/accepted) instead of a client-side owner comparison, so owner actions appear the same in both views (including for multi-project admins)
  - Render the image detail Metadata section with the shared TwoColumnDescriptionList component
  - Remove the two-step confirmation when removing project access in Manage Access; the remove action now applies immediately
- c63bad9: Fixed the Security Groups `Shared` filter returning groups from all projects for admin users (e.g. several `default` groups). Filtered lists are now always a subset of the unfiltered list, and sorting/search behave the same with and without filters. Aligned the list's DataGrid header with the Juno pattern and simplified the Name cell markup. `network.securityGroup.list` no longer accepts `tenant_id`; the scope always comes from `project_id`.
- d01c26b: Improved the not-found messaging in the router's default not-found component (`ServiceLevelDefaultError`). The title and body now reflect the context: inside a project an unmatched route reads as "Service Not Found", while an unmatched top-level route reads as "Page Not Found", each with a matching body and recovery action.

## 2.1.0

### Minor Changes

- 2feab20: Fixed "Delete Versions" (bucket header menu, versioned Ceph buckets) permanently deleting every object in the bucket instead of only its non-current versions and delete markers. It called the same full-wipe mutation as "Empty Bucket" with `includeVersionsAndDeleteMarkers: true`, which deletes every version and delete marker regardless of `IsLatest` and re-scans until the bucket is fully empty — so a bucket with one object holding old versions and another with only its current version ended up completely empty, the second object gone without ever having had a prior version.

  A new `storage.ceph.objects.deleteNonCurrentVersions` procedure replaces that call for this action. It performs a single paginated scan of the bucket's version history and, per key, keeps the current version if it's a regular object, or removes the whole key (including the delete marker) if the current record is a delete marker — so live objects are left untouched while already-deleted objects are fully cleaned out of the "Deleted" tab with no way to restore them afterwards, which the confirmation copy now says explicitly. The scan defers deciding a page's last key-group until it has been fully read (S3 recomputes `IsLatest` at list time, so acting on a group split across two list pages before the second page arrives could otherwise "undelete" an object whose remaining version gets relabelled current). The modal now also distinguishes the three outcomes instead of reporting a silent success: a run that deleted nothing, hit S3-side failures and did finish scanning is an error, while anything that deleted some versions or stopped short of the end of the bucket is reported as a partial result. Both failing outcomes are reported inline, inside the still-open modal, rather than through a toast: a clean success closes the modal and confirms with a toast as before, but a failure or a partial result keeps the modal open with an error message explaining what happened and, for a partial result, that the action should be run again — the retry is one click away, in the same modal. Per-key failures and an unfinished scan are reported together rather than one instead of the other — the server records an error and sets `isPartial` for the same skipped key, so the two routinely occur on the same run.

  Bound the S3 version scans behind folder and bucket state detection. `storage.ceph.versioning.checkDeletedContent` now performs a single paginated scan of the parent prefix (accepting a new optional `prefix` input) instead of one unbounded scan per folder, uses the standard 1000-key page size, honours the request abort signal, caps the scan at 20 pages, treats a truncated page that carries no continuation marker as a stop rather than a completed scan, and no longer swallows S3 errors. A new per-folder `isPartialScan` flag reports an incomplete scan (aborted, stopped at the page ceiling, or stopped on a truncated page with no continuation marker) instead of guessing, and the object browser shows such folders normally rather than hiding them. The flag is scoped to the folders the scan genuinely did not reach: a stop is reported against the last key actually read, so folders sorting entirely before it stay resolved. New `storage.ceph.containers.getState` procedure returns authoritative bucket emptiness/version flags in one request, replacing three truncation-prone client-side probes, which previously made "Empty Bucket" and "Delete Versions" disappear from the bucket menu on large buckets. It reports `isPartialScan` on the same three stop conditions, so `hasOnlyDeleteMarkers` is never asserted off a scan that never reached the end of the bucket.

  Behaviour changes worth noting for consumers:

  - "Empty Bucket" reports a failed wipe the same way "Delete Versions" does: the modal stays open with an inline error message instead of closing and raising a transient toast. Its `onError` prop is gone — the modal owns the report, so the three places that render it no longer pass one.
  - All three destructive bucket modals ("Delete Versions", "Empty Bucket", "Delete Bucket") now block Cancel, the close button and the Esc key while their mutation is in flight. For the first two that protects the report: it lives inside the modal, so dismissing mid-flight would discard the only record of what the run did. For "Delete Bucket", whose report is still a toast that outlives the modal, it is simply that a dialog should not be dismissable while the mutation it started is still running. "Delete Bucket" keeps the close-then-toast shape deliberately: `containers.delete` destroys nothing — S3 refuses a non-empty bucket outright — so a failure there is "nothing happened, try again" rather than a partial result that has to be read.
  - "Delete Bucket" and "Empty Bucket" now wait for their live `containers.getState` check to finish (an in-flight background refetch is treated as "not known yet", not as the stale cached answer) before rendering a verdict, instead of occasionally painting from a cached response while a fresher one was still in flight — a modal whose decision is irreversible should not decide on data that is, at that moment, being re-verified.
  - `objects.deleteNonCurrentVersions` and `containers.getState` are both new procedures on the app router — the reason this is a minor rather than a patch. `deleteNonCurrentVersions` returns its own shape (`{deletedCount, errorCount, errors, isPartial}`) rather than the bulk-delete shape: no per-key `deleted` array, since this mutation scans a whole bucket and that list would grow with the bucket instead of with the caller's input.
  - A key group `deleteNonCurrentVersions` cannot read — no record flagged `IsLatest`, or a record with no `VersionId` — is skipped and reported in `errors` rather than processed. Guessing in that state would have queued the group's live object for deletion by explicit version id, leaving no delete marker to restore from. A key whose versions, while still split across pages, exceed the scan buffer (`S3_MAX_BUFFERED_VERSIONS_PER_KEY`, currently 20 000 carried between pages — a key group that is no longer deferred - its last page, however many pages it took to get there - is processed regardless of size) is abandoned the same way instead of being accumulated in server memory. Each of those, an aborted run — including an abort that lands while the last page is being deleted — and a truncated page with no usable continuation marker sets `isPartial: true`, and the modal then reports that versions may remain instead of a clean success.
  - Callers that pass only `folders` to `checkDeletedContent` (the pre-existing input shape, still accepted) now get one scan of the folders' common parent prefix — falling back to the whole bucket when they share none — instead of N exhaustive per-folder scans. Such callers can therefore receive `isPartialScan: true` where they previously always got an exhaustive answer.
  - `checkDeletedContent` now rejects two input shapes it used to accept: a request giving neither `prefix` nor `folders`, and a `folders` entry that doesn't live under `prefix`. Both used to return `isPartialScan: false` — the flag that means "this answer is reliable" — for folders the scan never visited.
  - `checkDeletedContent` no longer swallows per-folder S3 errors and reports `hasDeletedContent: false`; a failure now surfaces as a tRPC error. Callers that relied on the silent degradation will start seeing errors they previously never saw.
  - `containers.getState` establishes emptiness with its own single-key `ListObjectsV2` rather than from the bounded version scan, so `isEmpty` is exact on a bucket of any size and is never affected by `isPartialScan`. An unversioned bucket costs exactly two requests regardless of size, since it has no version history to scan.
  - `containers.getState` takes `bucketName`, matching every other `containers.*` procedure, and returns the raw three-way `status` (`"Enabled" | "Suspended" | "Unversioned"`) alongside the collapsed `isVersioningEnabled` boolean. It has to issue `GetBucketVersioning` anyway, so a caller that needs to tell "Suspended" from "Unversioned" no longer pays a second round-trip to `versioning.getStatus` beside it.
  - Enabling or suspending versioning now refreshes both queries a bucket's versioning status is read from. The bucket header moved to `containers.getState` (which issues `GetBucketVersioning` anyway), while both versioning modals still invalidated only `versioning.getStatus`, so the header kept its pre-mutation "Versioning Enabled"/"Versioning Suspended" badge and went on offering the action just taken. Not for the length of a `staleTime`: a mounted observer does not refetch when its data goes stale and `refetchOnWindowFocus` is off globally, so the stale badge survived until some other mutation invalidated the query, the view remounted or the network reconnected. The two readers are now listed once, in `invalidateVersioningStatusQueries`, kept separate from `invalidateBucketQueries` because flipping the versioning flag changes no object, version or delete marker, and so has no business ordering that helper's prefix-wide deleted-content scan and two listings on top of the bucket-state scan this one runs anyway. The two lists overlap at `containers.getState` and now say so in both places.
  - The shared Ceph S3 client now sets a 5s `connectionTimeout`, which applies to every Ceph request, so a Ceph endpoint that accepts no connection fails fast instead of hanging on the SDK's default (no timeout). `requestTimeout` and the retry count are deliberately left at their defaults.

- 6ce6aea: Expand search to cover all visible columns across resources

  - **Flavors**: Search now includes vcpus, ram, disk, and swap in addition to id, name, and description
  - **Images**: Search now includes owner and size
  - **Projects**: Search now includes domain_name and domain_id
  - **Ceph Buckets**: Search now includes count, bytes, last_modified and creationDate
  - **Swift Containers**: Search now includes count, bytes, and last_modified

- dc918d4: An invalid or unavailable object-storage provider/storage-type URL (e.g. `/storage/swift/buckets`, `/storage/garbage/garbage`) now renders a real in-shell 404 (`Status status="error" code={404}`, inside `AuroraLayout`/breadcrumbs) instead of silently rendering the wrong list or bouncing to a fallback provider. Copy differs by cause: a bad address (mismatched `storageType`) says the page doesn't exist; a missing/unavailable provider says the object storage service isn't available for the project. The "no object store at all" case is unchanged and still redirects to the project overview, and that redirect always wins over any 404 condition. Both storage routes — the list and the deeper objects route — apply the same rule: the objects route used to silently rewrite a mismatched `storageType` to the canonical one (e.g. `/storage/ceph/containers/<bucket>/objects` → `/storage/ceph/buckets/<bucket>/objects`), and now 404s like everything else. The app never generated such a URL, so that redirect normalized nothing in practice while making one route the sole exception to the rule.

  Provider lookup (`swift`/`ceph`) now resolves by service **name** across all catalog types, matching how the backend already resolves services, instead of indexing the catalog by a hardcoded type string. This is what made the `CEPH_FALLBACK_ENABLED` workaround removable: it existed only to paper over Ceph being registered in the catalog under `object-store-ceph` rather than `object-store`, which the old guard never checked. A Ceph-only project (no Swift at all) now reaches `/storage/ceph/buckets` instead of being redirected to the project overview, and the nav/project-overview also pick up Ceph registered under either catalog type. A deployment where Ceph is genuinely absent from the catalog now gets an honest 404 instead of a page whose every backend call fails.

  Opening a container or bucket that does not exist now renders a 404 page offering a way back to the list, instead of mounting the detail page and letting each part of it fail on its own. Previously the page rendered for a name that isn't there: for Ceph that meant eight requests (bucket list, versioning, policy, CORS, lifecycle, two object listings, permissions) all answering 404, ending in a raw error banner under a header that still offered Delete and Empty for a bucket that doesn't exist; for Swift, a banner plus a toast and a bounce back to the list. The route now settles existence with a single request before rendering — a Swift `HEAD` on the container, or a new `storage.ceph.containers.head` procedure (one S3 `HeadBucket`, which — unlike listing buckets — also sees a bucket the project can read but doesn't own). Only a `NOT_FOUND` answer produces the 404: a permission denial, a missing Ceph EC2 credential (which has its own credential prompt further down the page), or a server error still render the page so it can report the real problem. The Swift check costs nothing extra: it is the same `HEAD` the container header already needed for its object count and size, and its answer is passed on as loader data to seed that query rather than being fetched twice.

  A request that fails on a container or bucket page — as opposed to a container that isn't there — now states the status the server actually answered with and offers the way back to that provider's list, instead of showing no status at all and a single exit that left the project entirely. The shared route-level error component it renders through hardcoded a 404, which would have labelled every failure "Resource Not Found"; it now takes the status as a prop, defaulting to 404 so its other call sites render exactly as before.

  Opening a folder that does not exist — a `prefix` in the URL that no object name starts with — now says so, instead of presenting an empty folder that can be written to. Both object browsers answer it from the listing they already load, so no extra request is made: an existing but empty folder is a real stored object (a zero-byte marker in Ceph, a `application/directory` object in Swift), and its absence is what distinguishes the two cases. The toolbar goes with the table, which closes a side door: Upload and Create Folder write to `<current prefix>/<name>`, so an invented path could previously be made real from the address bar — including a folder several levels deep at once, which the "no slashes in a folder name" rule otherwise prevents. The Deleted tab is not used to judge existence, since a live folder can legitimately have no versions.

  An address under `/storage/<provider>/<type>/` that matches no page — a truncated link such as `.../buckets/my-bucket`, or a mistyped tail such as `.../buckets/my-bucket/object` — now gets a storage-aware 404 leading back to that provider's bucket or container list, instead of a generic one whose only exit was the project overview.

  Selection and pagination in the Ceph object browser no longer survive a change of folder made outside the folder list. Clicking a folder row already cleared them; arriving at another folder any other way — browser back/forward, a deep link, an edited `prefix` in the address bar — did not, because that path only changes the URL. The visible effect was a bulk action still armed after the move: the count stayed, and Delete targeted objects from the folder just left (their full paths were at least shown in the confirmation). Along with it, a pagination cursor from the previous folder could be sent with the new one's listing, which asks the server to continue a listing that no longer exists.

  A `prefix` value that is valid base64 but not valid UTF-8 no longer reaches the Swift object browser as a real folder path — it was decoded into replacement characters and produced an empty listing for a folder that cannot exist. It now falls back to the container root, as it already did in Ceph.

  Analytics on the storage routes no longer interpolates a raw, unvalidated `$provider` URL segment into the emitted event name — previously any URL could mint an arbitrary `storage.<anything>.list` action, and this change makes such a URL stay on screen instead of redirecting away, so an unknown provider now falls back to the literal `objectstore`. The browser tab title on an unknown-provider 404 no longer reads "Storage Overview", a page that doesn't exist.

  Each storage route now fetches the service catalog once per navigation instead of twice: both guards run in a single `loader`, which replaces the previous `beforeLoad` + `loader` pair that queried `getAvailableServices` separately.

### Patch Changes

- 527f779: Fixed folders disappearing from the "All" tab of the object browser in a versioned Ceph bucket. Content would flicker in and then be replaced with "No objects found.", while the header count still showed the real number of items, and the missing folders remained visible under the "Deleted" tab. The "All" tab discarded any folder without a zero-byte placeholder object (`folder/`), which only Aurora's "Create folder" button writes, so this hit every bucket populated by another S3 client (Elektra, `s3cmd`, `rclone`, an SDK); the same check also hid a folder whose placeholder had a delete marker on it, even though the folder still had live content. The check was unnecessary in the first place: `ListObjectsV2` only ever returns current versions, so a `CommonPrefix` coming back from it already means the folder has live content, and a folder whose contents are entirely covered by delete markers never appears in the listing at all. The "All" tab now renders exactly what the listing returns. As a side effect, `versioning.checkDeletedContent` no longer runs for a normal folder view, saving up to `S3_MAX_SCAN_PAGES` (20) paginated `ListObjectVersions` requests per folder browsed; it still runs, unchanged, for the "Deleted" tab.
- 6300850: Fix the Ceph bucket policy editor rejecting and hiding policies that use Ceph's multi-tenancy principals. Principal ARNs were validated against the AWS grammar, which requires a 12-digit account ID, while RGW puts a tenant (the Keystone project UUID), an RGW account ID or nothing in that position — so no real principal passed. Because the same validation also ran when reading, an existing, actively enforced policy failed to load at all and the editor showed an error instead of the document. Reads now always return the stored policy text, principal syntax is left to RGW, and Resource ARNs may be tenant-qualified (`arn:aws:s3::TENANT:bucket`).
- 9775e4b: Detect the real cause of a failed project/domain rescope. Keystone returns HTTP 401 both when the base token is no longer valid (session changed/revoked in another tab) and when the requested scope cannot be authorized (project/domain missing or no role). These are now distinguished: an invalid base token surfaces as UNAUTHORIZED ("session changed") while a still-valid base token surfaces as NOT_FOUND ("Project Not Accessible"), instead of always showing a generic "Session Expired" message.
- 6ce6aea: Clear selections when server-side search changes in Swift containers and Ceph buckets
- 5c7517a: - Add Nova API version detection for flavor description field (requires microversion 2.55+)
  - Fix Nova microversion parsing to handle versions with minor >= 100 (e.g., 2.100)
  - Remove empty metadata padding in flavor edit modal
  - Fix controlled/uncontrolled input warning for rxtx_factor field

## 2.0.0

### Major Changes

- 060ec0b: Swift storage: container and folder creation now reject duplicate names, matching Ceph's existing bucket/folder behavior. Server-side duplicate detection for container creation branches on Swift's idempotent container-PUT response status (201 created vs 202 already existed), closing a race condition where concurrent creates could silently both succeed; this is paired with inline client validation. Folder creation adds the same client-side duplicate check Ceph already has. The Ceph bucket and Swift container creation modals now stay open on any failure (not just name conflicts) so the user can retry, closing only on success or Cancel; Swift's folder creation modal now disables Cancel/close while the request is in flight, matching the other three create modals. Also fixes a bug in the shared modal-tracking hook (`useModalTracking`) where unmemoized callbacks caused an effect in two Swift delete modals to re-run on every render instead of only on open/close, and a related bug where a failed-then-abandoned create (user hits Cancel after a failed attempt) went unrecorded by the same hook's analytics tracking.

  Container creation no longer applies caller-supplied metadata, ACL, or quota settings to a container that already exists before reporting the conflict — those settings are now applied via a follow-up request only after a genuine create. Folder creation (both Swift and Ceph) is now also verified server-side via an atomic conditional write (rejecting the write with `CONFLICT` if the folder already exists), which additionally fixes Swift folder markers being stored as a JSON blob instead of a proper zero-byte folder object. **Ceph's `storage.ceph.objects.createFolder` procedure is a behavioral break**: it previously succeeded idempotently when a folder already existed; it now throws `CONFLICT` instead, matching Swift and the object-store's proper create-if-not-exists semantics.

  Non-conflict failures in the bucket/container/folder create modals now surface as a persistent, dismissible in-modal error banner instead of an auto-dismissing toast, so the failure reason stays visible while the user retries (Ceph's folder-create modal previously showed the raw, untranslated server error string with no such handling at all). The bucket and container row-action menus now use the same accessible `PopupMenuToggle` + labeled `Button` trigger pattern used everywhere else in the app, instead of a bare icon. When a Swift container is created but its metadata/ACL/quota settings fail to apply, this now surfaces as a single "created with warnings" toast instead of a contradictory simultaneous "created" + "failed to create" pair.

  **Breaking (published API):** `storage.swift.createContainer`'s tRPC procedure now resolves to `{ created: true, optionsApplied: boolean, optionsError?: string }` instead of a plain `boolean`. If the container is created (the initial PUT succeeds) but the follow-up request that applies metadata/ACL/quota settings fails, the procedure no longer throws — it resolves with `optionsApplied: false` and an `optionsError` message, since the container already exists at that point and a thrown error would incorrectly suggest the create itself failed. **Also breaking:** `storage.ceph.objects.createFolder` now throws `CONFLICT` for an existing folder instead of resolving successfully (see above).

### Patch Changes

- 2b9bf93: Improve image modal UX
  - Add "e.g." prefix to Create Image modal placeholders (Image Name, Tags)
  - Update Tags helptext to "Press Enter or click Add to add a tag"
  - Add image count to bulk action modal titles (Delete/Deactivate/Activate)
  - Show image names instead of UUIDs in bulk action modals
  - Move protected/already-active/already-deactivated sections above main action list
  - Remove input-styled boxes from exception sections (protected/already-active/already-deactivated)
  - Use consistent Plural component for all section headings with counts
- cffc7ec: Standardize status and error handling across the dashboard, improve error handling, and update text casing.
- 1d0facc: - Fix flavor modal tests after translation and validation changes
- 7dca5fb: - Fix 50/50 width split in Flavor metadata DescriptionLists
  - Fix value input to use full available width in EditSpecModal
  - Fetch metadata separately in FlavorDetailsView to display metadata
  - Sort by Input width is now wider to allow all children to fit in one row
  - Remove view-only "Metadata" button - metadata now always visible in Details section
  - Simplify EditSpecModal to only support editing (not viewing)
  - Remove primary styling and icon from "Add Property" button in EditSpecModal
  - Remove primary styling and icon from "Add Project" button in ManageAccessModal
  - Remove background color from "Add Project" button container
  - Hide "Manage Access" menu item for public flavors instead of showing disabled
  - Fix "Manage Access" to only show when user has add_project or remove_project permissions
  - Use Message component instead of errortext for validation errors in ManageAccessModal
  - Improve Create Flavor modal with FormSections, helper text, and placeholders
  - Reorganize flavor details into two-column layout with Flavor Information and Hardware Specifications
  - Refactor EditSpecModal to save/delete metadata immediately instead of bulk save
  - Add toast notifications for metadata create/update/delete operations
  - Show validation errors as Message component above inputs instead of inline errortext
  - Disable key editing in metadata - keys are read-only, only values can be edited
  - Remove Cancel button from EditSpecModal (only Close button remains)
  - Invalidate metadata query when EditSpecModal closes to refresh metadata display
  - Show loading/error states for metadata section instead of hiding it
  - Add flavor_specs:list permission check - metadata section only renders when user has permission
  - Use persistent validation message instead of auto-dismissing toast for create property errors in EditSpecModal
- 2b9bf93: fix image modals to show "Unnamed" fallback and treat undefined protected field as unprotected
- 1d0facc: - Change ManageAccessModal from bulk save to direct add/delete operations
  - Add toast notifications for access add/remove success and error
  - Show validation errors in Message component above Add Project button
  - Remove Save Changes and Cancel buttons - changes apply immediately
  - Add progress indicators on Add and Delete buttons during operations
  - Disable operations while any add/delete is in progress
  - Fix property_key translation to show "Property Key" instead of "property_key"
  - Change "No metadata properties found" to "No Metadata Properties Found" (title case)
  - Disable Create Flavor button until all required fields are filled and valid
  - Force word break on metadata keys and values in flavor detail view and modal to prevent overflow
  - Shorten Public Flavor helptext in Create Flavor modal
- 8c7b1e1: Improve metadata modals and UI consistency in compute images and flavors
  - Remove duplicate DELETE confirmation in image metadata modal
  - Show "Edit Metadata" title when editable, "Show Metadata" when read-only
  - Hide "Save Changes" button in read-only mode
  - Increase modal size to "xl" for better visibility
  - Rename "Member ID" to "Project ID" in image sharing (issue #1296)
  - Sort popup menu items alphabetically with Delete last (separated by divider)
- 24c79e7: Remove non-functional chevron from project service cards
  Fix sort/filter inconsistencies across all lists:
  - Security Groups: remove "Project id" sort option (not in table)
  - Images: remove "Updated At" sort option, rename "Name" to "Image Name"
  - Flavors: match sort labels to table headers (vCPU, RAM (MiB), Root Disk (GiB), Swap (MiB))
  - Swift Containers: rename "Name" to "Container Name"
  - Ceph Buckets: rename "Name" to "Bucket Name"
- dedf5a8: Security Groups UI improvements and fixes: fixed Shared filter type error, added Stateful filter, debounced search, consistent Yes/No labels across filters and table, fixed kebab menu vertical alignment. Detail page now matches image detail layout with header actions, removed redundant description and counts, improved empty/loading/error states, clearer action labels ("Delete Rule", "Remove Policy"). Fixed ICMP rule rendering and "undefined" display in Range column. Added ID validation for security group rules and RBAC policies in request paths. Removed unused "network:security_group_rules:update" permission key.

## 1.3.0

### Minor Changes

- ab46357: fix(network): resolve floating IP issues

  - Fix crash after attach/detach actions
  - Fix error state leaking between modals
  - Fix long descriptions overflowing into kebab menu
  - Redirect to detail page after creating a floating IP
  - Ensure attach is the only primary action on the detail page
  - Add toast notifications for all CRUD operations
  - Rename "Preview" overflow action to "Show Details"
  - Replace empty/loading/error states with Juno Status component
  - Adjust sort-by fields
  - Update wording in attach and edit modals

### Patch Changes

- b79f440: Swift: the ACL explanation text in the container access-control modal now uses
  the default font colour instead of the low-contrast light colour, improving
  legibility at the small text size.
- 8f993b8: Ensure single primary action button per page on flavor and image detail views

## 1.2.0

### Minor Changes

- c3b52d4: Add server-side pagination to images list
  Fix race condition in pageMarkers state updates
  Fix safePage sync to prevent displaying wrong page
  Fix test to match new behavior of fetching all pages for accurate total count
- ce9aeb7: Gate Ceph/S3 Object Storage mutations behind `storage.canUser` permission checks, client-side, matching every other domain in the app. The following 11 mutation actions are now gated: generating a presigned/share URL for an object, deleting or restoring an object version, toggling bucket versioning, updating or deleting a bucket policy, creating/editing or deleting a CORS rule, creating/editing or deleting a lifecycle rule, and creating S3 (EC2) credentials. Bucket/object/folder create-delete-empty actions and the previously ungated Ceph bulk-action TODOs are also now wired to real permissions instead of hardcoded `true`.

  Read/list/view/download actions (bucket and object listing, downloading, viewing CORS/lifecycle/policy config, viewing version history) are **not** gated - this matches the existing convention across the rest of the app (RBAC differentiates who can change things, not who can see things).

  Operators who maintain a custom `storage.json` policy file need to add the 11 new rules for the gated actions to keep working as before: `storage:object_share`, `storage:object_version_delete`, `storage:object_version_restore`, `storage:container_versioning_update`, `storage:container_policy_update`, `storage:container_policy_delete`, `storage:container_cors_update`, `storage:container_cors_delete`, `storage:container_lifecycle_update`, `storage:container_lifecycle_delete`, `storage:credential_create`. If any of these rules is missing, the corresponding mutation controls simply render hidden (fail-closed) - there is no server error or crash.

  Two of these eleven rules are `rule:storage_viewer` rather than `rule:storage_admin`: `storage:object_share` (a presigned GET URL only re-exports the download access a viewer already has) and `storage:credential_create` (a self-service prerequisite for any Ceph access at all, including read-only browsing). Keep these two at viewer tier unless you deliberately want to lock read-only users out of S3 entirely.

- 0cadedd: Export generic breadcrumb primitives for use in embedded sub-apps and standalone consumers.

  - `useBreadcrumbs()` - reads the breadcrumb chain from any TanStack Router instance (static `crumb` in route `staticData` + dynamic crumbs from `useSetBreadcrumb`). Works outside OSS - suitable for SCI sub-apps with their own `RouterProvider`.
  - `useSetBreadcrumb(routeId, text)` - registers a dynamic breadcrumb label for a route at runtime; deregisters on unmount.
  - `DynamicBreadcrumbContext` / `DynamicBreadcrumbProvider` - context backing the dynamic crumb system; wrap any `RouterProvider` to enable `useBreadcrumbs` and `useSetBreadcrumb` inside it.
  - `usePushBreadcrumbs(breadcrumbs: BreadcrumbItem[])` - pushes a breadcrumb list into OSS's `BreadcrumbExtensionContext` so the OSS `Breadcrumbs` component can append them after its own trail.
  - `BreadcrumbItem` type - unified breadcrumb shape (`label`, `icon`, `onClick`, `active`).

  Internal: `ProjectInfoBox` renamed to `Breadcrumbs` and moved to `components/Breadcrumbs.tsx`.

- 4edfdc8: Replace route-injection pattern with standalone extension sub-app pattern for consumer services, and unify the registration vocabulary on "extension".

  Breaking changes:
  - `AdditionalProjectService` type renamed to `ServiceExtension`, and the `AuroraAppProps.additionalProjectServices` prop renamed to `serviceExtensions`
  - The `routes` field (type `AnyRoute`) is gone; register a `component` (type `FC<ServiceExtensionProps>`) instead: a standalone React component that mounts its own TanStack Router via `RouterProvider basepath={basePath}`
  - The `component` receives `ServiceExtensionProps` = `{ basePath, context }`, where `context` is a `ServiceExtensionContext`. Seed it into your own router (`createRouter({ routeTree, context })`) and read values via `useRouteContext`
  - `useProjectId` is no longer part of the public API. Extensions receive `projectId` via `ServiceExtensionProps.context` and read it from their own router context instead of the shared hook
  - `servicesRoute` export removed; consumers no longer inject routes into the OSS route tree

  New exports:
  - `ServiceExtension` - registration entry for a project-scoped service extension
  - `ServiceExtensionProps` - props type for service extension components (`{ basePath, context }`)
  - `ServiceExtensionContext` - extensible host-context object handed to a mounted extension; seed it into the extension's own router context
  - `PageContentHeader` - re-exported `ContentHeader` component for use in consumer service pages

  Additional changes:
  - On `/services/$serviceType/**` routes, OSS shows no section crumb (consistent with compute/network/storage). The project crumb links back to the project home, and extension sub-apps own every crumb below it via `usePushBreadcrumbs`.

  OSS now provides a dynamic catch-all route at `/_auth/projects/$projectId/services/$serviceType/**` that mounts the registered service extension component.

- 70b0da6: Add Ceph S3 bucket lifecycle configuration management. Implements full CRUD operations for lifecycle rules including expiration policies, noncurrent version expiration, and multipart upload cleanup.

  Lifecycle rules are now managed via a dedicated "Lifecycle Rules" tab on the bucket detail page (accessed via `?view=lifecycle-rules`), using a DataGrid with per-rule edit/delete and multi-select bulk delete. Each mutation refetches and validates the configuration before saving. Deleting the last rule automatically removes the entire lifecycle configuration. Storage-class transitions configured outside Aurora are preserved but not editable in the UI.

  The header menu actions for lifecycle rules have been removed in favor of the tab-based interface, consistent with the CORS rules architecture.

  **Additional improvements in this PR:**
  - Fix And-filter predicate counting to accept 2+ tags without other conditions (previously incorrectly rejected)
  - Improve CORS rules table accessibility with proper aria-labels matching delete modal identifiers
  - Replace O(n) rate-limiter cleanup with O(1) per-key timers in lifecycle/CORS/bucket-policy routers

- 4ade8c9: Add an overflow actions menu to the Swift in-container objects page, mirroring the Ceph bucket page's header/actions position. The menu exposes Manage Access, Preview and Edit metadata, Empty Container, and Delete Container, reusing the existing modals from the Swift container list page but now wired with real container metadata (object count / size) fetched via `getContainerMetadata` instead of a placeholder. Deleting a container while browsing its objects now navigates back to the container list instead of leaving the user on a now-dead page.

  **Additional improvements in this PR:**
  - Renamed several Swift storage action labels for consistency across container and object row menus and their confirmation modals (e.g. "Delete" → "Delete Object" / "Delete Container", "Copy" → "Copy Object", "Move/Rename" → "Move/Rename Object", "Edit Metadata" → "Edit Object Metadata", "Share URL" → "Share Object URL")
  - Reorganized the Swift objects page toolbar: "Create Folder" moved into a new overflow menu, "Upload Object" is now the primary action

### Patch Changes

- 273aebb: Swift: container and object "last modified" times now render in the viewer's
  local timezone. Swift returns these timestamps as UTC without a zone
  designator, which were previously parsed as local time and shown with an
  offset.
- 7c01ea2: Register CSRF protection before routes to prevent bypass
- 2275f02: Fix Ceph bucket list allowing "Empty Bucket" to be triggered on a bucket that already has no content (#1107):

  - `EmptyBucketModal` now re-verifies bucket contents on open and shows an info-only "This bucket is already empty" view (with just a Close button) instead of the destructive confirm form, guarding against stale list-cache data reaching the modal. This matches Swift's existing "Empty Container" behavior: the row action stays visible, and the live check on open decides whether there's anything to actually delete.

- ca098d0: fix: update dependencies to resolve security vulnerabilities

  - Update fastify to 5.12.1 (fixes CVE-2026-3635 trustProxy spoofing)
  - Update @commitlint/cli and @commitlint/config-conventional to 21.2.2
  - fast-uri updated to 3.1.6 and 4.1.3 (fixes CVE-2026-13676 variants)
  - Remove obsolete security overrides from pnpm-workspace.yaml

- 7036789: Prevent sort dropdown option labels from wrapping by increasing the minimum width of SortInput selects in affected views.
- af20f8b: Fixes padding in images data grid. Implements optimistic UI updates for image status changes (activate/deactivate) and triggers proper list refresh after image mutations (create, delete, member changes).
- 16e4e40: Swift: align the info icon in the containers info strip with the adjacent count
  and quota text.
- d35562a: Swift: the inline delete action in the container metadata editor now uses the
  default button colour instead of primary-danger, consistent with the object
  metadata editor.
- fb23589: fix(aurora): optimize DataGrid Action column width and clean up modal title styling
- ecc682a: Move Flavors and Images components from shared compute/-components/ directory to their respective feature directories for better code colocation
- d8da79a: Refactor Flavor EditSpecModal and ManageAccessModal to match the Image EditImageMetadataModal design pattern.

  **EditSpecModal changes:**
  - Add inline editing for existing specs (click to edit key/value)
  - Implement batch save pattern (Save Changes button saves all at once)
  - Use DescriptionList layout matching Images metadata modal
  - Improve hasChanges detection with actual key/value comparison

  **ManageAccessModal changes:**
  - Use two-column layout with fixed "Project" key and editable Project ID value
  - Implement batch save pattern (changes saved on modal confirm, not immediately)
  - Use full-width input field for better usability
  - Improve hasChanges detection with Set comparison of project IDs

- 77c41c6: - Add security warning to session cookie domain configuration about cross-subdomain trust requirements
  - Derive floating IP tenant_id and project_id from authenticated session instead of client input to prevent ownership confusion
- 7b38217: - Scope image upload progress tracking by projectId to prevent cross-tenant observation (keys now `projectId:uploadId` instead of bare `uploadId`)
  - Validate uploadId format to reject colon-containing values (prevents double-scoping attacks)
  - Await server session termination before redirect in logout flows; errors now shown to user instead of silently swallowed
  - Clear local session state even when server termination fails
- ad13a73: Swift: remove the container count from the limits tooltip so it's shown once
  (in the info strip, from the container listing) and no longer mismatches the
  eventually-consistent account metadata count.
- 127d410: Refactor loading and error states to use Juno's Status component for consistent
  UI presentation. Replace custom Spinner+Stack loading layouts and custom error
  layouts with the standardized Status component across route loaders and list
  views.
- 37221d0: Storage: fix incorrect DataGrid usage in the virtualized Swift and Ceph tables.
  The virtualized body now renders as a single grid wrapper with row children
  instead of one grid per row, improving performance, layout, and accessibility.
- f5f1ce0: - Standardize 15 deletion/confirmation modals to use TanStack Form + `useModalTracking` instead of `useDeleteConfirmation` hook
  - Zod schemas for validation with field-level error display
  - Consistent analytics tracking (`.open`/`.close` events) across all modals

## 1.1.0

### Minor Changes

- a9c257a: Consumers can now register additional project-scoped services in Aurora. Pass your service definitions via the `additionalProjectServices` prop on `AuroraApp` to plug in client-side routes, and register your BFF router via the existing `routers` config in `createServer`. Additional services are only shown to users when the service is available in the project's OpenStack service catalog and not excluded by the app's `enabledServices` list.

  This replaces the previously hardcoded PCA (Clavis) integration. PCA and any other consumer-specific service should now be registered this way rather than living inside the OSS package.

- 8e99f07: Remove the public `getAuthToken` endpoint that exposed raw OpenStack bearer tokens to JavaScript.

  **Migration:** Clients must stop calling `getAuthToken`. Use the supported server-side authenticated flow instead of requesting raw OpenStack bearer tokens from JavaScript.

### Patch Changes

- 94476a1: - Add ownership verification for EC2 credential deletion to prevent IDOR attacks
  - Return NOT_FOUND for unauthorized deletion attempts (prevents resource enumeration)
  - Make DELETE idempotent (404 on GET returns success)
  - Map 401/403 from identity service to proper error codes
- 1513d97: Update delete modals to use Modal built-in props and single-column DescriptionList, improve test accessibility using getByRole and getByLabelText queries, fix swap display to show "None" instead of "0 MiB", and replace array index keys with stable IDs

## 1.0.0

### Major Changes

- 2c7bd0e: Redact Swift TempURL and sync keys from metadata responses. Container and account metadata now return presence flags (`hasTempUrlKey`, `hasSyncKey`) instead of raw secret values, preventing unauthorized object access.

### Minor Changes

- 502a1e9: Add pre-signed URL sharing for Ceph (S3) objects. Eligible object rows now have a "Share URL" action that opens a modal to generate a time-limited download link — with 1 hour / 24 hour / 7 day presets or a custom duration (capped at the S3 maximum of 7 days). The link can be copied and shared without Aurora credentials, and the modal shows when it expires.
- b7576db: Add CORS configuration management for Ceph/S3 buckets. The bucket details page now has a "CORS Rules" tab (alongside Overview) with full CRUD for CORS rules — add, edit, delete individual rules, or bulk-delete a selection. The bucket header's actions menu also gained a "Delete CORS Rules" item to clear the entire CORS configuration in one step.
- d00f84a: Cap Swift TempURL lifetime and restrict to read-only by default
- 4c34ce8: feat(portal): offload Swift object downloads to a Web Worker

  Swift object downloads and previews now run in a Web Worker instead of decoding on the main thread, matching the Ceph object browser. Multiple downloads can run at once, each with its own progress and a cancel control, and a download keeps running when you navigate into another folder. Cancelling a transfer now stops it on the server too, rather than letting it finish in the background — which previously could exhaust memory and crash the tab when several large downloads were cancelled.

### Patch Changes

- 163b2d2: Swift: the object-browser breadcrumbs now sit in the table header row instead
  of above the toolbar, matching the Ceph layout.
- 9e817d0: Anchor the object storage tables' height to the page footer's actual position, so a custom footer of any height is accounted for. Previously a fixed allowance for the footer meant a taller custom footer overlapped the last rows and a shorter one left a gap.
- 0bfd055: Address design review on Ceph/S3 bucket CORS management: name the create action "Create CORS Rule" consistently across the trigger, modal title and submit button; demote the tag-input "Add" buttons so the modal has a single primary action; drop the redundant bucket-header "Delete CORS Rules" entry (per-rule and batch delete are unchanged); use the default DataGrid column layout; and tighten the spacing between the toolbar zones and between the bucket tabs and their divider.
- f367c07: - Update eslint 10.2.0 → 10.7.0
  - Update prettier 3.8.3 → 3.9.6
  - Update turbo 2.9.14 → 2.10.6
  - Update @changesets/cli 2.31.0 → 2.31.1
  - Update commitizen 4.3.1 → 4.3.2
  - Update prettier-plugin-tailwindcss 0.7.2 → 0.8.1
  - Update pnpm 10.34.4 → 11.16.0
  - Fix vitest localStorage mock for languageDetection tests
  - Fix e2e breadcrumb tests for Domain/Project combined format
- 10a497c: Rename login form heading from "Login to Your Account" to "Sign In to Your Account" for consistency with the Sign In label used throughout the authentication UI.
- 13e2ae1: Add explicit return type to createMockContext to fix TypeScript build error
- 7d9e6aa: Remove conflicting pnpm dependency that caused Docker builds to fail with version mismatch
- a0407b9: Fix user menu UI inconsistencies: hide the menu entirely when unauthenticated (Sign In button removed until functional), rename "Log Out" to "Sign Out" and remove the exitToApp icon from the sign-out item, apply default text color to User ID and User Domain fields, and replace the browser history entry on logout so the previous authenticated page cannot be reached via the back button.
- 03cde79: Sync floating IP filters, sort, and search to URL with fallback for invalid params
- e04eed1: Improve floating IP list search and UX
  - Unify layout of the datagrid header
  - Add search by floating IP address, fixed IP address, and network ID
  - Keep table visible while searching/filtering (no blocking loading screen)
- f66da80: Add bulk delete functionality for Ceph objects and versions
- 2309942: Aurora: give the filter and sort selects a consistent min-width so their
  menus no longer resize based on the selected value.
- 46256e9: Migrate Glance image notifications from the legacy Juno `<Toast>` component to the app-wide `NotificationManager` (`toast`) API, matching the Swift and Ceph storage views. Toast builders now return `{ message, ...options }` and callers dispatch severity directly (`toast.success` / `error` / `warning` / `info`); the per-screen toast state and `setToastData` plumbing are removed. Also hardens the image create/update/delete handlers against `undefined` error data (optional chaining on `error.data?.path` and null-safe error-message reads) so a failure can no longer throw inside its own `catch`.
- 9cdf0ae: Swift: reorder the objects toolbar so the primary Create Folder action is the
  last (rightmost) button, matching the right-aligned primary-button convention.
- 9645ac6: Add path traversal protection for OpenStack resource IDs via validateAndEncodeResourceId and encodeOpenstackPathSegment helpers
- d2c7efe: Swift: the delete-container versions-confirmation checkbox no longer shows an
  error icon before the user interacts with it, matching the other delete
  modals. Deletion gating is unchanged.
- 0eb35f0: Swift: opening a container that doesn't exist or that you don't have access to
  now shows a friendly notification and returns you to the container list,
  instead of rendering a technical error in the object view.
- 0653da8: Swift: right-align the container count and remaining quota (and the objects
  item count) in the list toolbar, matching Ceph, with bulk actions kept on the
  left.
- 92bbecd: Swift: a failed container-metadata update no longer shows both an inline error
  and a toast. The failure is shown inline in the edit modal, which stays open so
  the user can adjust and retry.
- c65b027: Reject absolute URLs in image pagination to prevent SSRF attacks
- c98bccf: Fix Swift account SSRF vulnerability. Add input validation to prevent SSRF attacks via account parameters. Rejects absolute URLs, path traversal, and malicious formats.
- 13e2ae1: Fix Swift container limits tooltip not appearing on hover
- 7d9e6aa: Update pnpm to 11.20.0
- a7b73a1: Swift: reword the container quota validation error to a positive instruction
  ("Must be a whole number, 0 or greater") instead of the previous
  double-negative phrasing, and reject non-integer quota values (both object
  count and total size), so decimals like "1.5" no longer pass validation.

## 0.23.1

### Patch Changes

- fa875c7: Size the object storage tables to the space actually available below them instead of a fixed viewport offset. Custom banners, wrapped toolbars or breadcrumbs above a table no longer push the page past the viewport and produce a second scrollbar.

## 0.23.0

### Minor Changes

- 1e9ba79: Add object upload for Ceph (S3) buckets. Files can now be uploaded from the
  object browser via a file picker or drag-and-drop, with upload progress,
  cancellation, and success/failure notifications — matching the existing Swift
  upload experience.
- a7ad5d1: Offload Ceph object downloads to a dedicated Web Worker.

  Downloading or previewing an object no longer blocks the UI. The transfer and its base64 decoding run off the main thread, so the object table stays responsive while a large object streams.
  Transfers are owned by a module-scope store rather than by the objects table. A download now survives folder navigation, spinner swaps, and leaving the bucket entirely — which is what the "download started" notification already promised the user. Concurrent transfers share a single persistent "Downloading…" notification, dismissed once the last one ends, however it ended: saved, failed, or cancelled.
  Cancelling is cooperative: the row clears immediately, the worker is asked to abort its request so the BFF stops reading from S3, and it is force-terminated only if it never reports back.
  Two notes for anyone embedding this package. The worker is bundled inline rather than emitted as a separate asset, so it survives being re-bundled by a consuming app — but an inline worker starts from a blob: URL, so a Content-Security-Policy must allow worker-src 'self' blob:. Aurora's own server now sets this; a consumer serving its own CSP needs the same. The library build also substitutes process.env.NODE_ENV, because the worker's bundled dependencies read it and a worker has no process to read it from.

### Patch Changes

- 8b44234: Fix React-dependent packages incorrectly listed as `dependencies` instead of `peerDependencies`, and improve developer experience so workspace package changes are reflected immediately without rebuilding.

  **Dependency fix:** Packages that use React context or hooks (`@lingui/react`, `@tanstack/react-query`, `@tanstack/react-router`, and others) were installed as private dependencies, causing consuming apps to end up with duplicate React instances. This produced "Invalid hook call" errors and silently disconnected context providers from their hooks. All React-context-using packages are now declared as `peerDependencies`. See `docs/0014_dependency_classification.md` for the classification rules.

  **Developer experience:** `packages/policy-engine` and `packages/signal-openstack` had an `exports` field that caused Node to always resolve them from their compiled `dist/` regardless of tsconfig path mappings. Since both packages are private (never published), the `exports` field has been removed. Node now falls back to `main`, and tsx's tsconfig path mappings route to TypeScript source directly. Combined with an updated `dev` script that watches server-side workspace package source, changes to any workspace package are picked up immediately by the dev server, no rebuild step required. Types are always up to date since the editor reads directly from source.

- cb548a4: Security group refactor

  Fixed permission-related bugs where users without appropriate permissions could see and attempt actions, and where error messages persisted when closing and reopening modals.

- 24a187e: Changed List styling to non-monospace
- 8944e74: Fix RouteError always showing default error message instead of tRPC messages from the response
  - \_\_root.tsx / $projectId.tsx — pass safeErrorMessage to RouteError for TRPCClientError to fix generic fallback text
  - Remove errorComponent at projects/index.tsx and images.tsx, it was catching it instead of letting it bubble to ProjectErrorComponent
  - expand ErrorBoundary to wrap the search bar too so it's hidden on error instead of orphaned above the error message
  - remove unused invalidateCsrfToken function

## 0.22.0

### Minor Changes

- 72d58f7: Add slot support for custom login component. Allows injecting a custom login UI via `slots.login` instead of using the default LoginForm.

## 0.21.0

### Minor Changes

- 0021456: Simplify auth flow and improve session handling
  - Move tRPC auth calls into AuthProvider for centralized session management
  - Add auto-logout on session expiry with return URL saved for redirect after re-login
  - Use uncontrolled form inputs in LoginForm for simpler code
  - Remove unnecessary useCallback wrappers (React 19 optimizes automatically)

### Patch Changes

- 566338f: Remove application-level rate limiting configuration from the Aurora server.

## 0.20.3

### Patch Changes

- 45e8c43: fix(aurora): fix CreateBucketModal not rendering when bucket list is empty

  Restructured BucketTableView to conditionally render empty state or table
  content, ensuring CreateBucketModal can be displayed regardless of bucket
  list state. Added test coverage for modal rendering with empty bucket list.

## 0.20.2

### Patch Changes

- 6dd15fd: Optimistically render projects page static content while project cards load via Suspense and useSuspenseQuery

## 0.20.1

### Patch Changes

- 7549dec: Fix project detail page slowdown by fetching single project instead of all projects
- 04cc26d: fix error message when ceph region is not set

## 0.20.0

### Minor Changes

- c55b535: Add `useScope` hook that returns `userDomainId` (from auth context) and `projectId` (from URL params) for convenient scope access

### Patch Changes

- 8679d8a: Consolidate session expiration logic and fix session handling edge cases.
  - Both immediate-expiry and timeout branches now call `logout()` for consistent logout handling
  - Remove redundant `getCurrentUserSession` fetch in the `/_auth` route guard (session is still probed in the "/" route loader on refresh)
  - Use `location.searchStr` in \_auth route to preserve exact redirect URL including hash fragments and avoid URLSearchParams re-serialization edge cases
  - Add comprehensive tests for AuthProvider and \_auth route redirect

## 0.19.1

### Patch Changes

- 622ad68: Fix missing type declarations for exported hooks and auth provider by using glob patterns in vite-plugin-dts configuration.

## 0.19.0

### Minor Changes

- 194a480: Ceph object storage: object downloads and previews can now be cancelled while
  in flight. The abort signal is propagated from the frontend through the BFF, so
  cancelling tears down the request instead of letting it run in the background.
  A toast is shown when a download starts, and a warning toast confirms when one
  is cancelled.

### Patch Changes

- 4518889: Add CSRF token caching to tRPC client to reduce redundant /csrf-token fetches. Concurrent requests now share a single token fetch, and a new `invalidateCsrfToken()` export allows cache invalidation on 403 responses.

## 0.18.0

### Minor Changes

- d2cc53d: Add support for custom tRPC routers with full type safety

  **New exports from `@cobaltcore-dev/aurora/server`:**
  - `AuroraRouterWithCustom<T>` - Type helper to merge custom routers with base Aurora router

  **New exports from `@cobaltcore-dev/aurora/client`:**
  - `CreateTypedTrpcReact<T>` - Generic type for typed React tRPC client
  - `CreateTypedTrpcClient<T>` - Generic type for typed vanilla tRPC client
  - `TrpcReact` - Type alias for the React tRPC client

  **Usage:**
  1. Define custom routers using `auroraRouter` and `protectedProcedure`:

  ```typescript
  import { auroraRouter, protectedProcedure } from "@cobaltcore-dev/aurora/server"

  export const customRouters = auroraRouter({
    feedback: auroraRouter({
      submit: protectedProcedure
        .input(z.object({ message: z.string() }))
        .mutation(async ({ input }) => ({ success: true })),
    }),
  })
  ```

  2. Register with `createServer`:

  ```typescript
  createServer({ routers: [customRouters], ... })
  ```

  3. Create typed client exports:

  ```typescript
  import type { AuroraRouterWithCustom } from "@cobaltcore-dev/aurora/server"
  import { trpcReact, CreateTypedTrpcReact } from "@cobaltcore-dev/aurora/client"

  type AppRouter = AuroraRouterWithCustom<typeof customRouters>
  export const trpc = trpcReact as unknown as CreateTypedTrpcReact<AppRouter>
  ```

  4. Use with full type safety:

  ```typescript
  const mutation = trpc.feedback.submit.useMutation() // ✅ Type-safe!
  ```

- 2f8cca6: Remove InactivityModal and redirect directly to login on session expiration

### Patch Changes

- 914411a: Simplify logout type - remove logoutReason tracking

## 0.17.1

### Patch Changes

- 21584e0: fix: resolve merge conflict in client index exports

## 0.17.0

### Minor Changes

- 2e9d83f: fix(aurora): improve project not found error handling with better UX
  - Add proper 404 error page when project doesn't exist or user lacks access
  - Extract scope resolution logic into reusable resolveProjectScope utility
  - Differentiate between "project not found" vs "scope operation failed" states
  - Catch NOT_FOUND errors from setCurrentScope instead of letting them bubble up
  - Display user-friendly error message with navigation options (back/home)

### Patch Changes

- 1376e9f: Fix useRouter warning by passing router as prop to AuthProvider instead of calling useRouter() hook internally

## 0.16.0

### Minor Changes

- df25d7c: Integrate Juno NotificationManager and replace legacy `<Toast>` notifications across the Swift object-storage UI. Container and object notifications (create, delete, empty, ACL/metadata, upload, download, copy, move, folder operations, temporary URL, and bulk actions) now fire through the centralized NotificationManager (`toast.success` / `toast.error` / `toast.warning`) for consistent placement, lifetime, and dismissal. Notification builders return `{ message, description }` instead of the legacy `{ variant, children }` toast props; the container bulk-empty builder additionally returns a `severity` so the caller dispatches the correct toast style from a single source of truth.

### Patch Changes

- 4291071: Add user ID and domain labels

## 0.15.0

### Minor Changes

- 3966415: refactor(ui): ceph ui improvements

## 0.14.1

### Patch Changes

- 1205d67: feat(aurora): add debug option to AuroraServerConfig

  Add missing `debug` configuration option to AuroraServerConfig and pass it
  through to contextConfig, allowing consumers to explicitly control OpenStack
  session debug logging behavior via server configuration.

## 0.14.0

### Minor Changes

- 219ed22: feat(aurora): make OpenStack session debug logging configurable

  Add optional `debug` field to `ContextConfig` to allow consumers to control
  debug logging in SignalOpenstackSession. Falls back to existing behavior
  (enabled in non-production) when not explicitly set.

## 0.13.1

### Patch Changes

- 40ad7cb: fix(aurora): gate projectOverviewBanner to only show when no service is active

## 0.13.0

### Minor Changes

- 532cf06: Add object download and preview for Ceph object storage, bringing Ceph to parity with the existing Swift capability.
  - Stream downloads through the BFF (`downloadObject`) with live progress tracking via `watchDownloadProgress`. Multiple downloads/previews can be in flight at once, each tracked and reported independently.
  - Row-click on an object previews it in a new browser tab when the type is safely renderable (images excluding SVG, video, audio, PDF, and plain text); everything else downloads directly. Scriptable types (HTML, JSON, XML, SVG) are intentionally excluded from preview since they can execute active content when opened from a blob URL.
  - New context-menu **Download** action always forces a file save, regardless of type.
  - The BFF resolves a reliable MIME type from the object key extension when S3/Ceph reports a generic or incorrect `Content-Type` (e.g. the `binary/octet-stream` default, or values set by some upload tools), so files preview correctly even without proper upload metadata.

- 16a5a52: fix Ceph findings for Q2 go-live

### Patch Changes

- f67c54f: Routes now track with meaningful names like `storage.swift.list` or `compute.flavors.detail` instead of raw URL paths like `/_auth/projects/$projectId/storage/$provider/$storageType/`

## 0.12.1

### Patch Changes

- 4abf513: chore(aurora): update locale message catalogs

## 0.12.0

### Minor Changes

- e070437: feat(server): replace crossDomainCookie with explicit cookieDomain config

  **Breaking change:** `crossDomainCookie` and `ENABLE_CROSS_DASHBOARD_COOKIE` are removed.

  Use the new `cookieDomain` config option (or `COOKIE_DOMAIN` env var) to explicitly set
  the cookie domain for cross-subdomain sharing (e.g., `.example.com`).

  When not set, cookies are host-specific (no cross-subdomain sharing).

  Also changes `SameSite` cookie attribute from `strict` to `lax` for consistency with
  other dashboards and better UX when following external links.

### Patch Changes

- 63e7834: chore(aurora): upgrade Juno UI components to 9.1.0 and fix margins in overview
- 94552b7: Sort projects alphabetically by name on the projects overview page
- 63e7834: Combine domain and project in breadcrumb (domain/project)

## 0.11.0

### Minor Changes

- 8689aa9: Add badge support to ContentHeader component. Badges can be passed via the `badges` prop and will display on the left side of the actions row below the divider. Also adds consistent mb-8 margin to the header element.
- c67430d: Add JsonEditor component for bucket policy editing
  - New `JsonEditor` component with line numbers and smart indentation
  - BucketPolicyModal now uses JsonEditor with improved UX:
    - Auto-selects template when loaded policy matches a predefined template
    - Empty policy field deletes the policy from the bucket
    - Save button disabled when no changes made
  - Backend validation improvements:
    - Strict schema validation rejects unknown fields
    - Added NotPrincipal, NotAction, NotResource support
    - Human-readable error messages (Statement 1 instead of Statement.0)

- 32223ac: Integrate Juno NotificationManager and replace legacy `<Toast>` notifications across the Ceph object-storage UI. Bucket, object, and credential-prompt notifications now fire through the centralized NotificationManager (`toast.success` / `toast.error` / `toast.warning`) for consistent placement, lifetime, and dismissal. Notification builders return `{ message, description }` instead of the legacy `{ variant, children }` toast props.
- bd484d5: Add `serviceBanner` slot — renders below the page title divider on service pages, receives `auroraContext.currentService`

### Patch Changes

- 4325092: Remove inactivity timeout logout
- 4325092: fix: add router to useCallback dependencies in AuthProvider

  Fixes stale closure issue where logout and closeInactivityModal callbacks could capture outdated router references.

## 0.10.0

### Minor Changes

- 783d7f0: Ceph global refactor, ui/ux changes, bugs fixing

### Patch Changes

- e232ad0: Improve login error handling to show specific error messages for invalid credentials (401 errors) instead of generic "unexpected error". Simplify SideNavBar implementation by removing complex state management and keeping navigation sections always open.
- 7a5acd1: Fix Swift Object Storage UI findings from UX review (#916)

  **Destructive modals — high-risk pattern**

  Applied `<Message variant="danger">` + type-to-confirm `<TextInput>` to all irreversible bulk actions:
  - `DeleteFolderModal`: danger Message, type `"delete"` to confirm
  - `DeleteObjectsModal`: danger Message, type `"delete"` to confirm, count-aware title (`Delete # Object / Delete # Objects`)
  - `EmptyContainersModal`: danger Message, type `"empty"` to confirm, count-aware title and bulk menu label (`Empty # Containers`), `<DescriptionList>` for container names, removed "Please note:" prefix

  **GenerateTempUrlModal**
  - Title `"Share object:"` → `"Share URL:"`, row menu item renamed to match
  - "No Temp URL key" warning wrapped in `<Message variant="warning">`
  - Generate URL button disabled when no key is configured
  - Cancel label: `"Close"` → `"Cancel"`

  **MoveRename and Copy modals**
  - Title capitalisation: `"object"` → `"Object"`
  - Target path `<TextInput readOnly>` replaced with plain `<p>`
  - Destination picker filters to folders only
  - New folder form: placeholder, button order, and dismiss label (`"Cancel"` → `"Discard"`) corrected

  **ManageContainerAccessModal**
  - Title capitalisation: `"container"` → `"Container"`, `font-mono` removed from container name
  - "Before proceeding" warning wrapped in `<Message variant="warning">`
  - Redundant intro paragraph removed; "Changes take effect immediately" note added above Save
  - ACL preview rows replaced with `<DescriptionList>`
  - Preview headings renamed to `"Read ACLs — Preview"` / `"Write ACLs — Preview"`

  **Bulk action scoping**
  - Folder rows show a disabled `<Checkbox>` with a `<Tooltip>` instead of an empty cell
  - Bulk delete button uses count-aware label (`Delete # Object / Delete # Objects`)

  **DataGrid header cleanup**
  - Select-all header checkbox removed from `ContainerTableView` and `ObjectsTableView`
  - Dead `allSelected` / `handleSelectAll` logic removed

  **Monospace removal**
  - `font-mono` removed from all user-defined name/path values across Swift views

## 0.9.0

### Minor Changes

- 00bfb76: Add new consumer extension points and service filtering:
  - `login` slot — replaces the default login form; useful for OIDC environments
  - `serviceBadge` slot — renders inline next to each service label in the side nav and project home cards; receives `auroraContext.currentService`
  - `servicePageActions` slot — renders beside the service page title in `ContentHeader`; receives `auroraContext.currentService`
  - `projectsBanner` slot — renders below the "Projects" heading on the projects list page
  - `projectOverviewBanner` slot — renders below the project description on the project overview page
  - `enabledServices` prop — whitelist of service keys; when provided, only listed services appear in the nav and project home cards
  - Refactor `SideNavBar` into `buildNavSections` utility for better testability

## 0.8.1

### Patch Changes

- bae772e: upgrade juno-ui-components to 9.0.1; add description to project header; fix non-clickable breadcrumb items showing pointer cursor; redesign project overview service cards to match project card layout

## 0.8.0

### Minor Changes

- ce6bb7a: Adds behavioral analytics support to Aurora through a new generic onTrackEvent callback prop

### Patch Changes

- 2182bff: Expose the `res` (FastifyReply) object in `AuroraPortalContext` to allow consumer tRPC procedures to set response headers and cookies.
- ae3a00b: Upgrade @cloudoperators/juno-ui-components
- e89fdbb: Fixes a race condition where router analytics subscription was being set up before the `onTrackEvent` callback was available in the router context. This prevented analytics events from being tracked properly.
- 874b07d: Fixed pagination in the Flavor and Image pages: the current page now updates based on number input in the pagination component.

## 0.7.0

### Minor Changes

- 662f071: Make `createServer` extensible for consumers. Extra tRPC routers can now be passed via `routers` in `AuroraServerConfig` and are merged into the Aurora router at startup, sharing the same context (session, cookies, OpenStack). The tRPC primitives needed to build compatible routers (`auroraRouter`, `protectedProcedure`, `projectScopedProcedure`, `domainScopedProcedure`, and the scoped input schemas) are now exported from the package. Built-in HTTP metrics collection has been removed from `createServer` — consumers can register their own metrics solution on the `FastifyInstance` returned before calling `.listen()`.

## 0.6.0

### Minor Changes

- 0f4de1b: Adds UI for managing Bucket Policy in Object Storage Ceph

### Patch Changes

- 8185a39: Use SideNavigationGroup for Compute/Network/Storage/Services section headers, bump juno-ui-components to 8.1.0, and remove domain/project breadcrumb from the page header.
- 8185a39: Add domain/project context block to side navigation, replacing the home item.
- 96fe087: Hide the Ceph (Object Storage) navigation item when the Ceph service is not available. The item is now gated on the service-discovery result and the route is guarded so direct navigation when the service is absent no longer leads to a broken view.
- 9f9015a: Fix cookie name configuration not being respected from env var. `DASHBOARD_COOKIE_NAME`, `ENABLE_CROSS_DASHBOARD_COOKIE`, and `INSECURE_COOKIES` env vars are now correctly forwarded by the OSS consumer. The default cookie name is defined once in `SessionCookie` and exported as `DEFAULT_COOKIE_NAME` for use throughout the package.
- aa91ba8: Ceph object storage UI fixes and storage-route improvements:
  - Add an "All buckets" breadcrumb in the object browser so users can navigate directly back to the bucket list.
  - Introduce a dynamic `storageType` route segment (`buckets` for Ceph, `containers` for Swift) and enforce the canonical segment per provider, redirecting non-canonical URLs.
  - Always pass the required `storageType` parameter when navigating back to the bucket/container list, preventing a runtime navigation failure.
  - Scope the bucket list "select all" to the currently visible rows so selections hidden by an active search filter are no longer dropped.
  - Align Ceph terminology with S3 ("container" → "bucket") across types, UI, and locale strings.

## 0.5.0

### Minor Changes

- 3536c95: Migrate policy files from YAML to JSON and unify storage policies
  - Convert all policy files from YAML to JSON format (compute, image, networking, storage)
  - Unify Swift and Ceph policies into single storage.json with consistent Swift terminology
  - Add startup validation for engine configuration in createPermissionRouter
  - Update router definitions to use .json filenames instead of .yaml

  Benefits:
  - Better tooling support (schema validation, editor autocomplete)
  - Consistent naming: storage:containers:_, storage:objects:_, storage:folders:\*
  - Backend-agnostic API (UI doesn't distinguish Swift vs Ceph)
  - Fewer files to maintain (4 instead of 6 policy files)
  - Errors caught at startup instead of runtime

- 33ac5e9: Add branding slots, appName prop, and pageFooter slot to AuroraApp.
  - `slots.logo`: consumers can now supply a custom logo component rendered in the page header, replacing the default Aurora SVG
  - `slots.pageFooter`: consumers can now supply a custom footer component rendered at the bottom of the page, replacing the default empty footer
  - `appName`: string prop that replaces the hardcoded "Aurora" text in the header breadcrumb and logo title

- fe78936: feat(metrics): add Prometheus metrics for infrastructure monitoring

  Added comprehensive Prometheus metrics collection for HTTP requests, including:
  - `aurora_requests_total`: Counter tracking total HTTP requests with labels for status_code, method, route, endpoint_type, and project_id
  - `aurora_request_duration_seconds`: Histogram measuring request latency with the same label dimensions
  - `aurora_exceptions_total`: Counter tracking unhandled exceptions by exception type

  Key features:
  - Intelligent route normalization to control cardinality (tRPC procedures, static assets, SPA routes, Vite dev paths)
  - Per-project visibility via project_id label extracted from URLs and query parameters
  - tRPC batch request support (comma-separated procedures in route label)
  - Excludes /metrics endpoint from collection to prevent recursion
  - Debug logging for skipped metrics to aid troubleshooting

  New endpoint: `GET /metrics` exposes metrics in Prometheus text format for scraping.

  Note: project_id label creates one time series per unique project. Monitor Prometheus memory usage in production deployments with thousands of projects.

- 9b00ac4: implement three-zone DataGrid header for Object Storage (Swift)
- c954a3e: Ceph fixes multiple ui/ux issues
- f73a00f: implement three-zone DataGrid header for Object Storage (Ceph)

### Patch Changes

- 2db15e8: Compute, network, and service overview routes now redirect to the project overview
- 3a5a69b: New styling for project overview and new playwright tests
- 42471fb: feat(portal): compute image and flavor UI improvements

  **Images**
  - Detail page: More Actions button now appears for accepted shared images (pending/suggested images keep inline Accept/Reject via SharedImageBox and do not show the menu) — closes #902
  - Detail page: Accept action added for pending shared images in More Actions; SharedImageBox retains inline Accept button for the detail body
  - Detail page: Image ID and Owner Project ID rendered with ClipboardText for one-click copy
  - Detail page: spacing fixes for SharedImageBox and actions row

  **Flavors**
  - Detail page: users with view-only spec access (`flavor_specs:list`) see a **Metadata** button; users with create/delete access see **Edit Metadata** — closes #907
  - Detail page: Metadata and Manage Access moved into the More Actions menu (action parity with list row)
  - List view: `flavor_specs` permissions fetched and propagated to list row and EditSpecModal
  - List view: Metadata item gated on spec permissions; view-only users see **Metadata**, editors see **Edit Metadata**
  - List view: new **Access Type** column shows Public or Private status for each flavor — closes #908
  - List view: popup menu uses default icon toggle (consistent with Images); Manage Access disabled for public flavors
  - Manage Access modal: Flavor ID column removed for a simpler two-column layout — closes #909

  **Error handling**
  - Overview, Images list, and Flavors list wrapped with ErrorBoundary to catch policy file mismatch errors that reject `canUser`/data promises via `React.use()`

- 42471fb: refactor(portal): remove accept/reject confirmation modals from image table row

## 0.4.0

### Minor Changes

- fc1bc08: show domain name on project cards by fetching auth/domains and using new juno heading system
- 641c699: ceph - apply ui/ux improvements from swift design reviews
- 5ab571f: Remove bundled OpenStack policy files from the aurora package. Consumers must now supply their own policy files via the `policyDir` option in `createServer`. The built-in `permission_policies/` directory is no longer shipped with the package.
- e5d39a9: Add bucket versioning UI with enable/disable/suspend functionality

### Patch Changes

- 711736c: fix(portal): add error component to images route to preserve layout on errors and fix ButtonSize type errors
- fc861d5: Add Clavis CA import certificates functionality

## 0.3.1

### Patch Changes

- a046b17: Image tabs are now in the action bar.

## 0.3.0

### Minor Changes

- ddd8b37: Add extensible slot system for consumer widgets

  Introduces `Slot`, `slots`, and `SlotProps` — a shadow DOM-based mechanism that lets consumers inject custom UI widgets into defined extension points in the Aurora layout.
  - `slots` — object of named slot components passed via `AuroraAppProps`
  - `SlotProps` — typed props supplied to each widget, including `auroraContext.client` for BFF access
  - `Slot` — internal component that renders a widget inside an isolated shadow root
  - `sideNavBanner` — first slot, rendered at the bottom of the project sidebar

### Patch Changes

- 4f41ac0: Deleted project list view, keeping only the card view
  Improved card view: responsive grid, ContentHeading for card titles
  Replaced manual padding divs with Juno Container
  Side nav collapsing text fixed via Juno update
  SideNavigationItem manages its own open/close state internally, so Juno's chevron no longer desyncs from the open prop
  Added routeTree.gen.ts to eslintignore

## 0.2.2

### Patch Changes

- 98db18f: added clavis CA create certificates functionality

## 0.2.1

### Patch Changes

- f14ab83: bump @cloudoperators/juno-ui-components to 6.5.0; add to minimumReleaseAgeExclude in pnpm-workspace.yaml; remove aurora-portal i18n step from pre-commit hook
- a194c98: Fix package publishing issues found during initial consumer testing:
  - Removed `@cobaltcore-dev/policy-engine` and `@cobaltcore-dev/signal-openstack` from published `dependencies` — both are private packages bundled into the server build via tsup and must not be listed as npm dependencies
  - Added `permission_policies/` to the `files` array so OpenStack YAML files are included in the published package

- 717d53f: fixed race condition of setTitle and refactored breadcrumb

## 0.2.0

### Minor Changes

- b8a4cd7: `@cobaltcore-dev/aurora` is now available as a standalone npm package.

  Install it directly:

  ```bash
  npm install @cobaltcore-dev/aurora
  ```

  **Server** — starts a Fastify BFF pre-wired with OpenStack tRPC routes:

  ```ts
  import { createServer } from "@cobaltcore-dev/aurora/server"

  createServer({
    identityEndpoint: process.env.IDENTITY_ENDPOINT,
    bffEndpoint: process.env.BFF_ENDPOINT,
  }).then((server) => server.listen({ host: "0.0.0.0", port: 4000 }))
  ```

  **Client** — self-contained React dashboard UI:

  ```tsx
  import { AuroraApp } from "@cobaltcore-dev/aurora/client"
  ;<AuroraApp bffEndpoint="/polaris-bff" theme="theme-light" />
  ```

  All configuration flows in from the consumer — the package never reads `process.env` or `localStorage` directly. See the [README](https://github.com/cobaltcore-dev/aurora-dashboard/tree/main/packages/aurora) for the full usage guide.
