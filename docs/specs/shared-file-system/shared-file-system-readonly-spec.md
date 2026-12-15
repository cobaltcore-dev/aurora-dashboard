# Epic: Shared File System Storage (read-only) scope

Source BRD: [shared-file-system-readonly-brd.md](shared-file-system-readonly-brd.md)
Target surface: Aurora Dashboard — built-in scope (**Pattern A**: file-based TanStack Router routes under `$projectId/shared-file-system/`, server tRPC router registered via `buildBaseRouter()`, nav section/entry in `buildNavSections.ts`)
Development context (source of truth): `.claude/context/aurora-dashboard.md`, `.claude/context/juno.md`
Status: ready-for-engineering

> **Scope framing (BRD §6).** Phase 1 is strictly **read-only** — no create/extend/shrink/delete, no snapshot-create/revert, no manage/unmanage, no replica create/promote/resync, no access-rule or share-network / security-service mutation; mutation is a separate later phase. The scope is presented as **three tabs — Shares · Share Networks · Security Services** (E7). **Snapshots and replicas are not tabs** — they are nested inside an individual share's detail (E7). The MVP is the **tab shell + Shares tab (list) + share detail (metadata + export locations + nested snapshots + nested replicas) + share-snapshot detail** (sub-issues 2–5). The **Share Networks tab + detail**, the **Security Services tab + detail**, and the **cross-scope deep-links** (sub-issues 6–9) are fast-follow within the same phase — headline functionality, sequenced immediately after the shares MVP but not blocking first release. Status/empty/error/loading state handling is **folded into each sub-issue** where it applies rather than tracked separately. **There is no data-refresh mechanism in phase 1** (see Engineering decision E1).

> **Net-new on both tiers.** **Nothing Manila-related exists in the codebase today** — no client route, no server router, no types. The closest precedents are the **Volumes** scope (net-new, multi-resource tab shell, "snapshots of this X" nested section) and the **Networks** scope (net-new, nested list-in-detail sub-tables, ID-based cross-scope deep-links). Reference `Volume/` and `Network/` for the server layout and the volumes / network `routers`+`floatingips` resources for the client layout.

> **Manila is often absent.** Unlike Neutron/Nova/Cinder, the shared-file-system service is **not** present in every OpenStack deployment. The catalog gate is therefore load-bearing: in regions without Manila the scope simply does not appear (a natural dark-launch). Confirm the catalog registration early (O3).

## Confirmed UX / component decisions (grounded in Juno UX docs + sibling implementations)

These must be used **verbatim** by implementers. The reference list views are the volumes list and the network `routers` / `floatingips` views, which compose Juno primitives rather than the monolithic `ListToolbar` wrapper:

1. **List toolbar — composed 3-zone DataGrid header** built from `DataGridToolbar` + `SearchInput` (`@cloudoperators/juno-ui-components`) plus the shared `ListToolbar/{SortInput,FiltersInput,SelectedFilters}` sub-components (`client/components/ListToolbar/`), with Zone 1 in a bare `Stack` and Zone 2 and Zone 3 each in their own `DataGridToolbar` (Juno DataGrid INV-4 — never merged into one), as `compute/images/-components/List.tsx` does. Each of the three list tabs uses the same composition:
   - **Shares — Zone 1:** sort `Select` (Name / Status / Size / Created) + direction toggle. **Zone 2:** `SearchInput` (placeholder: matches Name and ID) + filter `Select`s for Status, Protocol, Share type, Availability Zone, Visibility + active-filter pills with "clear all". **Zone 3:** item count + last-updated timestamp. **No refresh button** (E1).
   - **Share Networks — Zone 1:** sort `Select` (Name / Subnet count / Created) + direction toggle. **Zone 2:** `SearchInput` + Status filter `Select` + active-filter pills. **Zone 3:** count + last-updated. Columns: Status · Name / ID · Subnet Count · Created · menu.
   - **Security Services — Zone 1:** sort `Select` (Name / Type / Created) + direction toggle. **Zone 2:** `SearchInput` + a Type filter `Select` + pills. **Zone 3:** count + last-updated.
2. **Row navigation — clickable row + scaffolded overflow menu.** The whole row is clickable to open the detail route or, for leaf items, the detail Panel (`datagrid.md`); nested interactive elements (overflow menu, deep-links) call `event.stopPropagation()`. The last column keeps an overflow menu (`⋮`) holding a single **"Show Details"** item in phase 1 — the extension point for future mutation actions and to reserve the column `min-width` now. (Conscious divergence from `popup-and-overflow-menus.md`, same decision as the Networks / Volumes / Instances scopes.) The label follows `docs/guardrails/guardrails.md` ("Show Details", first item), which takes precedence over earlier "View details" wording.
3. **Detail presentation — route pages for resources, Panels for leaves.** Share detail at `…/shared-file-system/shares/$shareId`; share-network detail at `…/shared-file-system/share-networks/$shareNetworkId`; security-service detail at `…/shared-file-system/security-services/$securityServiceId` stay full route pages. Because the **share detail** and the **share-network detail** each have nested sub-tables + sections, implement those two in the **directory route form** (`shares/$shareId/index.tsx` with a co-located `shares/$shareId/-components/` subtree; same for `$shareNetworkId`), matching the `floatingips` resource. The **security-service detail** is simpler and may use the single-file form (`security-services/$securityServiceId.tsx`), matching `routers` / `flavors`. The **share-snapshot detail**, the **subnet detail** and the **share-server detail** are leaves with no route of their own: each opens in a Juno `Panel` at 50% of the screen width (app-side override; Juno has only `default`/`large`) on its parent detail page, and its state lives in URL search params so every opened Panel still has a shareable URL: `…/shared-file-system/shares/$shareId?tab=snapshots&panel=snapshot&id=<snapshotId>` (a snapshot of the share, from its Snapshots sub-table), `…/shared-file-system/shares/$shareId?panel=source-snapshot&id=<snapshotId>` (the snapshot the share was created from, from its Source Snapshot field), `…/shared-file-system/share-networks/$shareNetworkId?panel=subnet&id=<subnetId>` and `…/shared-file-system/share-networks/$shareNetworkId?tab=share-servers&panel=share-server&id=<shareServerId>` (both also under `…/shared-file-system/shares/$shareId/share-network/$shareNetworkId` when the share network was opened from a share). A **security service** opened from a share network's Security Services tab also opens in the share-network Panel, `…/shared-file-system/share-networks/$shareNetworkId?tab=security-services&panel=security-service&id=<securityServiceId>` (also under `…/shares/$shareId/share-network/$shareNetworkId`), following Juno `page-and-user-flow.md` (a Panel when the user should stay in the parent's context); the top-level security-service detail stays a full route page. Panels show their fields in one column without a "General … Data" heading, a stated departure from guardrails DETAIL-2 (the share server's backend details follow at the end of the same list). Opening or closing a Panel pushes a history entry, so Back closes it. Leaf pages have no breadcrumb entry.
4. **Scope tab shell — Shares · Share Networks · Security Services (E7).** The scope renders a Juno `TabBar` (`appearance="tabs"`, per `docs/guardrails/guardrails.md`; `TabNavigation` is deprecated) with three peer tabs: **Shares** (list at `…/shared-file-system/shares`), **Share Networks** (list at `…/shared-file-system/share-networks`), and **Security Services** (list at `…/shared-file-system/security-services`). The scope root (`…/shared-file-system`) redirects to the first tab the user may list, in the order Shares → Share Networks → Security Services, falling back to Shares when none is allowed or the check fails. Each tab hosts its own full DataGrid list; opening a row navigates to that resource's detail route (the detail pages are full route pages, not nested inside the tab). Snapshots and replicas are **not** tabs — they are nested sections inside the share detail. Tab prior art: the Volumes scope's Volumes · Snapshots `TabBar`. The tab shell is part of the MVP (sub-issue 2) so the two fast-follow tabs are drop-ins rather than a re-layout.

## Confirmed engineering decisions

Grounded in the current Aurora codebase (`Volume/` and `Network/` server layouts; the volumes list / `floatingips` / `routers` client resources as reference implementations):

- **E1 — No refresh mechanism in phase 1.** No `refetchInterval` auto-poll, no SSE subscription, and no manual refresh button. Rationale identical to the Networks/Volumes/Instances scopes: `refetchInterval` is unused anywhere in Aurora; the only real-time pattern (tRPC-over-SSE) is purpose-built for upload/download progress and does not watch OpenStack resource state; and a manual refresh button is not an established pattern in the sibling views. Data loads on route navigation / component mount. The Zone-3 **last-updated timestamp is retained**, fed from the query's `dataUpdatedAt` and rendered relative. Refresh of transitional states (`creating`, `extending`, `migrating`, replica `out_of_sync`, …) is deferred. _(Resolves BRD Q-F7.)_
- **E9 — 403 is an error `Status`.** 403 in the Shared File System scope is an error `Status` titled "Insufficient Permissions" with a resource-specific body, at page, section, DataGrid and Panel level (STATE-1/STATE-6); page- and route-level ones show code 403. 401 still redirects.
- **E2 — Scoped name resolution; ID-based deep-links.** A share's `share_network_id` / `snapshot_id` / `share_group_id`, a snapshot's `share_id`, and a share-network subnet's `neutron_net_id` / `neutron_subnet_id` are shown as IDs and rendered as **deep-links** to the target detail route (or, for a snapshot, the detail Panel on its share) keyed on that ID (consistent with the Networks `device_id` → router and Volumes snapshot → volume treatment); building a link needs only route construction. Names are resolved in three places only:
  - **Intra-scope Manila links on detail pages** (share → share network, share ↔ snapshot) show the target's name with the ID beneath, taken client-side from that target's own cached detail query, with no BFF lookup (#1534). A share's Source Snapshot opens the snapshot Panel on the same share; a link to the page the user is already on is plain text (name + ID).
  - **Neutron names on the share-network detail only** (the Subnets sub-table and the subnet detail Panel): `getShareNetworkById` resolves them in the BFF, best effort, with one batched lookup per resource type for the distinct IDs. A failed or not-visible lookup falls back to the ID, and Neutron never fails the Manila read.
  - **List cells stay plain IDs**, and no list procedure resolves names.

  The cross-scope Neutron link **degrades to not linked** when the Networks scope is unavailable; intra-scope links are always rendered, and an ID that does not resolve lands on the target's not-found (or access-denied) page — detecting an unavailable object up front would need an API call (see sub-issue 8). _(Copy-to-clipboard follows existing Aurora ID-copy affordances where IDs are shown; no new copy component is built.)_

- **E3 — Status sort order (attention-first).** Shares: `error` / `error_deleting` / `*_error` → transitional (`creating`, `creating_from_snapshot`, `deleting`, `extending`, `shrinking`, `migrating`, `reverting`, `manage_starting`, `backup_*`, …) → `inactive` / `awaiting_transfer` → `available`; unknown strings last. Snapshots: `error` / `error_deleting` → transitional (`creating`, `deleting`, `restoring`, `migrating`, `manage_starting`) → `available`. Replicas sort by `replica_state` attention-first: `error` → `out_of_sync` → `in_sync` → `active`. The sort-direction toggle flips it.
- **E4 — tRPC namespace `sharedFileSystem.*`**, procedures `listShares`, `getShareById`, `getShareExportLocations`, `listSnapshots` (accepts `{ shareId }`), `getSnapshotById`, `listReplicas` (accepts `{ shareId }`), `listShareNetworks`, `getShareNetworkById`, `listSecurityServices` (accepts optional `{ shareNetworkId }`), `getSecurityServiceById`, `revealSecurityServicePassword`, `listShareServers` (accepts `{ shareNetworkId }`, pre-checks the share network's ownership, then `GET /share-servers?share_network_id=`, with no `/detail` variant) and `getShareServerById` (`GET /share-servers/{id}`; the server's `project_id` must equal the token's project, because Manila's `show` has no project check; `backend_details` is returned only when the caller has `share_servers:details` permission, otherwise stripped by the schema), plus a permission router. `revealSecurityServicePassword` is a **mutation** (POST, never query-cached) with the same permission (`security_services:read`) and ownership checks as `getSecurityServiceById`, returning only `{ password }`; the client calls it through `trpcReact…useMutation({ gcTime: 0 })` and resets it on Hide and on unmount, so no cache entry outlives the field. Every other response, including the lists and `getSecurityServiceById`, has the password stripped. Follow the **Networks / Volumes** nested-namespace convention — a single `sharedFileSystem` server router grouping all resources — because they live in one scope. Server resource objects in `server/SharedFileSystem/routers/{shareRouter,snapshotRouter,replicaRouter,shareNetworkRouter,securityServiceRouter,shareServerRouter,permissionRouter}.ts`; types in `server/SharedFileSystem/types/`; error handlers / helpers in `server/SharedFileSystem/helpers/`; registered as `buildSharedFileSystemRouters(policyDir)` in `server/routers.ts` within `buildBaseRouter()`, mirroring `buildNetworkRouters` / `buildVolumeRouters`. _(Confirm the exact Manila list endpoints at build: `GET /shares/detail`, `GET /shares/{id}/export_locations`, `GET /snapshots/detail?share_id=`, `GET /share-replicas/detail?share_id=`, `GET /share-networks/detail`, `GET /security-services/detail[?share_network_id=]`.)_
- **E5 — No pagination in phase 1.** All three lists render all rows; search / sort / filter are entirely client-side over the single list response. None of the sibling list views paginate consistently, and project-scoped share/share-network/security-service counts are typically small. Revisit only if real projects show large counts.
- **E6 — Enumerated filters.** Share Status, Protocol, Share type, Availability Zone and Visibility (public/private) filter `Select`s offer the known Manila values (E3 lists) plus a graceful "other" bucket for free-string facets; Security Service Type offers `ldap` / `kerberos` / `active_directory` + "other". Options for Share type / AZ are derived from the distinct values present in the response. Leaving a filter unselected means "any" (no pill, no filtering).
- **E7 — Three-tab scope; snapshots & replicas are nested on the share detail; export locations and security services are nested too.** Shares, Share Networks and Security Services are three peer tabs in one scope (UX decision 4). They are **not** separate nav entries. **Snapshots and replicas are not tabs** — the share detail shows a read-only **"Snapshots of this share"** section (backed by `GET /snapshots/detail?share_id=<id>` — server-side filter) and a **"Replicas of this share"** section (`GET /share-replicas/detail?share_id=<id>`), always present (see E8 for why `has_replicas` is not used as a gate). The **share-network detail** nests a subnets sub-table, an associated-security-services list (`GET /security-services/detail?share_network_id=<id>`) and a share-servers list (`GET /share-servers?share_network_id=<id>`). Share servers open in a detail Panel on the share-network detail (UX decision 3). The **share detail** nests an export-locations list (`GET /shares/{id}/export_locations`, sub-resource since v2.9; the `preferred` flag since v2.14). A share snapshot opens in a **detail Panel** on the share detail; replicas get **no** detail route in phase 1 (shown only in the nested list).
- **E8 — Microversion handling.** The server sends a fixed `X-OpenStack-Manila-API-Version: 2.65` on every Manila call (no negotiation) and parses responses **tolerantly**, degrading per field when a value is absent. Confirmed against region-one in sub-issue 1 (#1484): the deployment supports `2.0`–`2.100` (Dalmatian, 2024.2), so 2.65 clears every gate this scope needs _(O6 resolved)_:
  - **`share_type_name`** — ≥ 2.6.
  - **Export locations** — a sub-resource since 2.9; the **`preferred`** flag appears only from **2.14**.
  - **Replicas** — `/share-replicas/*` needs the `X-OpenStack-Manila-API-Experimental: True` header from 2.11 to 2.55 and is stable (no header) from **2.56**; at 2.65 no experimental header is sent.
  - **Share-network subnets** — `share_network_subnets` from 2.51; on older microversions the Neutron fields live directly on the share-network object. The BFF normalises both shapes.
  - **URL form** — `project_id` is optional in the URL when the deployment max is ≥ 2.60, so the BFF uses the catalog endpoint as-is.
  - **Share servers** — the list view at 2.65 has `share_network_subnet_id` (2.51–2.69; replaced by `share_network_subnet_ids` from 2.70) and no `created_at`; `show` adds `created_at` and `backend_details` (returned only with `share_servers:details` permission, stripped otherwise). Api-ref: https://docs.openstack.org/api-ref/shared-file-system/#share-servers
  - **No client-side version gate** — because the version is pinned at 2.65, the client never hides a section on microversion grounds.
  - **`has_replicas` is not trusted** — the live probe showed `has_replicas: false` for a share whose only replica is the active primary. So the share detail always shows the Replicas section and relies on its empty state.

## Epic index

| Sub-issue | Title                                                             |   In MVP?   | Blocked by |
| --------- | ----------------------------------------------------------------- | :---------: | ---------- |
| 1         | API & environment gate                                            |   prereq    | —          |
| 2         | Scope scaffold, tab shell, routing, nav & auth                    |   ✅ MVP    | 1          |
| 3         | Shares tab — list project shares                                  |   ✅ MVP    | 1, 2       |
| 4         | Share detail — metadata + export locations + snapshots + replicas |   ✅ MVP    | 3          |
| 5         | Share-snapshot detail Panel — metadata + source share             |   ✅ MVP    | 4          |
| 6         | Share Networks tab — list + detail (subnets, Neutron, sec-svc)    | fast-follow | 2          |
| 7         | Security Services tab — list + detail                             | fast-follow | 2          |
| 8         | Cross-scope deep-links (share network · Neutron · share)          | fast-follow | 4, 5, 6, 7 |

## Dependency graph

```
1  API & environment gate
└─ 2  Scope scaffold, tab shell, routing, nav & auth
   ├─ 3  Shares tab — list shares ─────────────────── (MVP releasable: 2 + 3 + 4 + 5)
   │  └─ 4  Share detail — metadata + export locations + nested snapshots + replicas
   │     └─ 5  Share-snapshot detail Panel — metadata + source share
   ├─ 6  Share Networks tab — list + detail (subnets, Neutron mapping, security services)
   └─ 7  Security Services tab — list + detail
         └─ 8  Cross-scope deep-links (needs 4 + 5 + 6 + 7)
```

Critical path to MVP: **1 → 2 → 3 → 4 → 5** (the tab shell lands in 2). Fast-follow extends **2 → 6**, **2 → 7**, then **8** (which needs 4, 5, 6, 7). The three tabs (3, 6, 7) are independent of each other once the scaffold + tab shell (2) exists. Deep-links (8) are layered on top of the detail views once they exist.

---

# Epic — Shared File System Storage (read-only) scope

Give Aurora project members a read-only view of their project's Manila shares, their snapshots and replicas, their share networks, and their security services — in context, no CLI.

## 1 — API & environment gate

**What to build:** Nothing to code — a tracking/verification sub-issue that the backing API and dev environment are ready, so every downstream sub-issue has a clear green light.
**Blocked by:** None (can start immediately) · **Status:** ready-for-agent

**Checklist**

- [x] Confirm OpenStack **Manila (shared file system) v2** is reachable via the Keystone service catalog **in the target region(s)** — confirmed in **region-one**. Catalog registration: **type `sharev2`, name `manilav2`** (drives the nav gate — O3 resolved). Public endpoint: `https://share-3.region-one.example.com/v2`; internal: `http://manila-api.internal.region-one.example.com:8786/v2`.
- [x] Record the deployment's **max supported microversion** (`GET /` on the Manila endpoint returns `min_version`/`max_version`); confirm the microversion the BFF should request (E8/O6). **Confirmed in region-one:** `2.0`–`2.100` (Dalmatian, 2024.2); the BFF requests **2.65** (see E8 for the gates it clears).
- [x] Confirm the list/show endpoints: `GET /shares/detail`, `GET /shares/{id}`, `GET /shares/{id}/export_locations`, `GET /snapshots/detail` (+ `?share_id=`), `GET /snapshots/{id}`, `GET /share-replicas/detail?share_id=`, `GET /share-networks/detail`, `GET /share-networks/{id}`, `GET /security-services/detail` (+ `?share_network_id=`), `GET /security-services/{id}` (all project-scoped). Dev/QA: use project **demo** in region **region-one** (UI team already has access — no special credentials needed). **Confirmed:** every list call and the share / share-network show calls return `200` for a non-admin member; snapshot and security-service show calls could not be exercised (no such objects in demo).
  - [ ] **Note — server-side filters:** `GET /snapshots/detail?share_id=`, `GET /share-replicas/detail?share_id=` and `GET /security-services/detail?share_network_id=` are the documented, supported ways to scope the nested sections to a parent object (confirm each returns `200` for a non-admin project member at build). _The `share_id` / `share_network_id` filters could not be exercised in demo (no matching objects), so the BFF also filters the response itself._
- [ ] Confirm the test project contains the data shapes every view must render, or seed / fall back to realistic mock data for any missing shape:
  - [ ] a share in `available` with non-empty **export locations** and **metadata**
  - [ ] a share created **from a snapshot** (non-null `snapshot_id`) and a share with a non-null `share_network_id`
  - [ ] a share with at least one **snapshot** and a share with at least one **replica** (with varied `replica_state`)
  - [ ] a share / snapshot in a **transitional or error** state (to exercise status rendering + attention-first sort)
  - [ ] a **share network** with ≥ 1 subnet carrying `neutron_net_id` / `neutron_subnet_id` — ideally mapping to a network visible in the Networks scope (to exercise the deep-link)
  - [ ] a **security service** of each `type` (`ldap`, `kerberos`, `active_directory`), associated with a share network
- [x] Note: Manila response shapes are well-known and stable (additive microversions), so UI implementation may begin against mock data regardless of seed status. _demo holds a share with a share network and export locations (no metadata, snapshots, error states or security services); the remaining shapes are covered by mock data and component tests._

**BRD Reference** — API §7 (Details, Catalog Registration) · Microversion Appendix (Q-F8).

---

## 2 — Scope scaffold, tab shell, routing, nav & auth wiring

**What to build:** The net-new `shared-file-system` scope — the route tree, the **Shares · Share Networks · Security Services tab shell**, the server-side tRPC router (with the Manila microversion header), the nav entry, the catalog guard — so that an (initially empty) Shares page renders with all three tabs, is reachable from navigation, and can call Manila through the BFF. This is the foundation every story sub-issue builds on. Net-new on both tiers (reference the Volumes and Networks scopes). **In MVP.**
**Blocked by:** 1 · **Status:** ready-for-agent

**Acceptance Criteria**

- [ ] A new route tree exists under `…/projects/$projectId/shared-file-system/` — Shares-tab list route `shared-file-system/shares/index.tsx` (with `shared-file-system/index.tsx` redirecting to the first tab the user may list — Shares, Share Networks, Security Services — falling back to Shares), share detail `shared-file-system/shares/$shareId/index.tsx` (**directory form**), Share-Networks-tab list route `shared-file-system/share-networks/index.tsx`, share-network detail `shared-file-system/share-networks/$shareNetworkId/index.tsx` (**directory form**), Security-Services-tab list route `shared-file-system/security-services/index.tsx`, security-service detail `shared-file-system/security-services/$securityServiceId.tsx` (single-file form) — following the file-based routing used by the sibling resources. Leaf details (share snapshot, subnet, share server, and a security service opened from a share network) have no routes: they open as Panels on their parent detail via `?panel=…&id=…` (UX decision 3).
- [ ] A **tab shell** (`TabBar` with `appearance="tabs"` and `TabBarItem`s **Shares**, **Share Networks**, **Security Services**) wraps the three list routes; the scope root redirects to the first tab the user may list (Shares, Share Networks, Security Services), falling back to Shares. Each tab hosts its own list (sub-issues 3, 6, 7); opening a row navigates to the resource's full detail route (not nested in the tab). Tab prior art: the Volumes scope's Volumes · Snapshots tabs (E7).
- [ ] A per-scope catalog guard (`shared-file-system.tsx` layout with a `beforeLoad`) that redirects to the project landing page when the Manila service is absent from the catalog. Use the gate that matches the deployment's catalog registration — either `serviceIndex["sharev2"]?.["manilav2"]` (exact `[type][name]`) or `hasServiceByName(serviceIndex, "manila"|"manilav2")` (name-only). **This gate is load-bearing** — Manila is often absent. _(Open item O3.)_
- [ ] A server-side tRPC router is registered as `buildSharedFileSystemRouters(policyDir)` → `sharedFileSystem: auroraRouter({ ... })` in `server/SharedFileSystem/routers/index.ts`, pulled into `buildBaseRouter()` via `server/routers.ts` (mirroring `buildNetworkRouters` / `buildVolumeRouters`). All procedures use `projectScopedProcedure` so the server injects `X-Auth-Token` via `signal-openstack` and the browser never holds the token. The server also sets the **`X-OpenStack-Manila-API-Version`** microversion header (E8). Server service handle: `ctx.openstack?.service("<manila-type>")`.
- [ ] A **Shared File System** navigation entry is added in `buildNavSections.ts` (a single entry opening the scope on its default Shares tab). Add it either as a new top-level section (seeded in the `sectionMap`) or within a storage grouping — kept **separate from** the existing block-storage (Volumes) and object-storage (Swift/Ceph) entries. Add a matching service card on the project landing page `projects/$projectId/index.tsx`.
- [ ] A user without the Manila read capability for the active project does not see the nav entry; a user who reaches the route without the capability sees the standard unauthorized state (not a crash/blank page). Add a permission router following the sibling `permissionRouter.ts` pattern. _(O4 resolved — upstream Manila policy keys, see the roll-up.)_

**Aurora / Juno implementation notes**

- Pattern A built-in scope — reference the **Volumes** scope end-to-end (multi-resource tab shell, net-new server router `Volume/routers/index.ts` `buildVolumeRouters`) and the **Networks** scope (nested list-in-detail, directory-form detail `floatingips/$floatingIpId/index.tsx`).
- Tab shell: `TabBar` / `TabBarItem` from Juno (`appearance="tabs"`), driving the active tab from the route (Shares = `shared-file-system/`, Share Networks = `…/share-networks/`, Security Services = `…/security-services/`).
- tRPC namespace: **`sharedFileSystem`** with the procedures listed in E4.
- Route/URL state (search/sort/filter) via TanStack Router search params, Zod-validated.
- **Microversion:** set `X-OpenStack-Manila-API-Version` on every Manila call in the BFF (E8).

**BRD Reference** — Target Surface §3 · API §7 (Auth Mode, Catalog Registration, Discovery) · Auth §8 · Appendix (Framework Notes).

---

## 3 — Shares tab — list project shares

**What to build:** The Shares tab's list — a DataGrid of the current project's shares with the confirmed composed 3-zone toolbar, clickable rows that open the detail route, and per-row status. Fully handles its own loading / empty / error / unauthorized states.
**Blocked by:** 1, 2 · **Status:** ready-for-agent

**User story:** As a Project Member (Viewer), I want to see a list of the file shares in my project, so that I can get an overview of my project's shared file storage at a glance.

**Acceptance Criteria** (from BRD §5.1 Story 1)

- [ ] Lists all shares in the current project in the **Shares tab** (default tab). Columns appear in this order: **Status · Name/ID · Protocol · Size · Share type · Availability Zone · Visibility · Share network · Created · ⋮ (menu)** (Status first is a product decision). Each row shows:
  - [ ] **Name** — ID beneath the name
  - [ ] **Protocol** (`share_proto`)
  - [ ] **Size (GiB)**
  - [ ] **Share type** — `share_type_name` when present, else the `share_type` UUID
  - [ ] **Availability Zone**
  - [ ] **Visibility** — Public / Private (`is_public`)
  - [ ] **Share network** — `share_network_id` when set; `- -` when unset. **Plain ID only in the list — no name resolution (E2) and no deep-link; the share-network deep-link lives in the share detail (sub-issue 4)**
  - [ ] **Created** timestamp
  - [ ] **Status** — visible status indicator tolerating any Manila string (see E3 list)
  - [ ] a **row overflow menu** with a single **"Show Details"** item (phase-1 extension point)
- [ ] The whole row is clickable and navigates to the share detail route; nested interactive elements call `event.stopPropagation()`
- [ ] **Searchable** by name and ID
- [ ] **Sortable** by name, status, size, and created. Status sorts attention-first per E3, flipped by the direction toggle
- [ ] **Filterable** by status, protocol, share type, availability zone, and visibility (E6), with active-filter pills + "clear all"
- [ ] Description, metadata, export locations, snapshots, replicas, `snapshot_id`, `share_group_id`, and capability flags are **not** shown in the list — they live in the detail view
- [ ] **No pagination** (E5): all rows render; search/sort/filter are client-side over the single `sharedFileSystem.listShares` response
- [ ] **States:** DataGrid-scoped loading indicator; a friendly empty state ("No shares in this project") distinct from a filtered-empty state ("No shares match your filters"); a DataGrid-scoped error state with a **retry** affordance on backend/5xx/timeout; the standard unauthorized state on 403

**Aurora / Juno implementation notes**

- Build the 3-zone header by composing `DataGridToolbar` + `SearchInput` + `ListToolbar/SortInput` / `FiltersInput` / `SelectedFilters` — Zone 1 in a bare `Stack`, Zone 2 and Zone 3 each in their own `DataGridToolbar` (INV-4); copy the structure of `compute/images/-components/List.tsx` and the volumes list.
- All search/sort/filter are **client-side** over the single `sharedFileSystem.listShares` response (`GET /shares/detail`) — no extra API calls, no server-side query params in phase 1.
- **Refresh:** none (E1). Zone 3 shows count + last-updated (`dataUpdatedAt`, relative); no refresh button.
- Default empty-cell placeholder `- -`; for the Name column, if a share has no name show its ID (per `datagrid.md` writing rules).

**BRD Reference** — Story §5.1 Story 1 · Error/empty states §7 · Auth §8.

---

## 4 — Share detail — metadata + export locations + nested snapshots + nested replicas (full route page)

**What to build:** The share detail route — a full page (directory form) with a metadata section (description list), a read-only **export locations** list, a read-only **"Snapshots of this share"** list, and a microversion-gated **"Replicas of this share"** list, plus the share-network deep-link. Each nested section handles its own load/error/empty state; a failure in one does not blank the rest of the page.
**Blocked by:** 3 · **Status:** ready-for-agent

**User story:** As a Project Member (Viewer), I want to open a share and see all its metadata, where it is exported, and its related objects, so that I can understand its configuration, how to mount it, and what depends on it.

**Acceptance Criteria** (from BRD §5.1 Story 2 & Story 3)

- [ ] Full route page at `…/shared-file-system/shares/$shareId` (directory form), reachable by clicking a list row and directly via URL
- [ ] **Metadata section** (description list) shows all list fields plus: Name, ID, Status, Size (GiB), Protocol, Share type (name + UUID), Availability Zone, Visibility, Description, Metadata (key/value pairs), Created / Updated timestamps, and capability flags (`snapshot_support`, `create_share_from_snapshot_support`, `revert_to_snapshot_support`, `mount_snapshot_support`, `replication_type`, `has_replicas`) when present
- [ ] **Export locations** section: for each export location show the export `path` and the `preferred` flag; empty → explicit empty state ("No export locations"). Backed by `sharedFileSystem.getShareExportLocations` (`GET /shares/{id}/export_locations`, sub-resource since v2.9, `preferred` since v2.14 — E8)
- [ ] **Share-network deep-link:** `share_network_id` renders as a deep-link to the share-network detail (`…/shared-file-system/share-networks/$shareNetworkId`); `snapshot_id` opens the source-snapshot Panel on this share (`…/shared-file-system/shares/$shareId?panel=source-snapshot&id=<snapshotId>`); `share_group_id` renders as a plain ID
- [ ] **Snapshots of this share** section/sub-table: Status, Name/ID, Size, Created (Status first, as in the Shares list — product decision) — each row opens the share-snapshot detail Panel (sub-issue 5; `?tab=snapshots&panel=snapshot&id=<snapshotId>`); empty → "No snapshots for this share". Backed by `sharedFileSystem.listSnapshots({ shareId })` (`GET /snapshots/detail?share_id=<id>` — server-side filter)
- [ ] **Replicas of this share** section (always shown; not gated on `has_replicas`, which Manila can report as `false` for a share with replicas — E8): Status, ID, Replica state (`active`/`in_sync`/`out_of_sync`/`error`), Availability Zone, Created (Status first, as in the Shares list — product decision); empty → "No replicas for this share". Backed by `sharedFileSystem.listReplicas({ shareId })` (`GET /share-replicas/detail?share_id=<id>`)
- [ ] Description and metadata shown when present; absent → explicit `- -` (not omitted)
- [ ] Access rules, host admin fields of the share, block-storage and object-storage content are **not** shown on the share detail (the share network's own share servers are shown on the share-network detail, sub-issue 6)
- [ ] **States:** page-scoped loading (Spinner) while the share loads; a scoped error state with retry on failure; standard unauthorized state on 403; each nested section (export locations, snapshots, replicas) scopes its own fetch failure to an inline error + retry and does not blank the rest of the detail

**Aurora / Juno implementation notes**

- **Data source:** `sharedFileSystem.getShareById` (`projectScopedProcedure`); for the MVP it is acceptable to select from the already-fetched `listShares` cache when navigating from the list, but support a standalone fetch for direct-link/refresh.
- **Nested sections** each use their own scoped procedure (export locations, snapshots, replicas) — a bounded handful of calls per detail open, not a per-row fan-out (BRD §7).
- **Replicas (E8):** the replicas query runs whenever the user may list replicas; there is no microversion gate (the BFF pins 2.65) and no `has_replicas` gate.
- Detail layout: follow the `floatingips` directory-form detail (`$floatingIpId/index.tsx` + `-components/`) with a description list + nested tables.
- **Refresh:** none (E1).

**BRD Reference** — Story §5.1 Story 2 & Story 3 · API §7 · Auth §8.

---

## 5 — Share-snapshot detail Panel — metadata + source share

**What to build:** The share-snapshot detail Panel — a Juno `Panel` (50% of the screen width) on the share detail page, not a full page, showing the snapshot's metadata and its source `share_id`. Handles its own load/error/unauthorized states inside the Panel.
**Blocked by:** 4 · **Status:** ready-for-agent

**User story:** As a Project Member (Viewer), I want to open a share snapshot and see its metadata and its source share, so that I can understand what it captured and where it came from.

**Acceptance Criteria** (from BRD §5.1 Story 3)

- [ ] The Panel is part of the share detail page and has its own URL in search params, reachable directly and on reload: `…/shared-file-system/shares/$shareId?tab=snapshots&panel=snapshot&id=<snapshotId>` from a snapshot row in the share detail (row click or "Show Details"), and `…/shared-file-system/shares/$shareId?panel=source-snapshot&id=<snapshotId>` from the share's Source Snapshot field. Closing the Panel removes both params; Back closes it. There is no share-less snapshot address and no snapshot breadcrumb entry
- [ ] An address that pairs a share with a snapshot that is not related to it (typed by hand), or a `source-snapshot` that is not the share's source snapshot, replaces itself with the owner share's snapshot Panel (`…/shares/<share_id>?tab=snapshots&panel=snapshot&id=<snapshotId>`)
- [ ] **Metadata section** shows: Name, ID, Status, Size (GiB), Protocol (`share_proto`), Description, Created timestamp, and the source **share** `share_id`
- [ ] The source `share_id` is plain text (name + copyable ID) when it is the share whose page the Panel is on, and an **ID-based deep-link** to the share detail (`…/shared-file-system/shares/$shareId`) otherwise; an ID that no longer resolves lands on the share detail's not-found page
- [ ] Description shown when present; absent → explicit `- -`
- [ ] **States:** Panel-scoped loading; error state with Try Again, 404 and 403 shown inside the Panel (the Panel checks snapshot read permission itself)

**Aurora / Juno implementation notes**

- **Data source:** `sharedFileSystem.getSnapshotById` (`projectScopedProcedure`); may select from the `listSnapshots` cache when navigating from the share detail, with a standalone fetch for direct-link/refresh.
- **Refresh:** none (E1).

**BRD Reference** — Story §5.1 Story 3 (share-snapshot detail) · API §7 · Auth §8.

---

## 6 — Share Networks tab — list + detail (subnets, Neutron mapping, security services)

**What to build:** The Share Networks tab — a DataGrid list (peer tab, sharing the sub-issue-2 tab shell) plus a directory-form detail page that nests a subnets sub-table (with the Neutron mapping) and an associated-security-services list. Handles its own loading / empty / error / unauthorized states.
**Blocked by:** 2 · **Status:** ready-for-agent

**User story:** As a Project Member (Viewer), I want to see my project's share networks and, for each, its subnets, the Neutron networks they map to, and its security services, so that I can understand how my shares reach the tenant network and how access is secured.

**Acceptance Criteria** (from BRD §5.1 Story 4 & Story 5)

- [ ] **List** in the **Share Networks tab** at `…/shared-file-system/share-networks`. Columns: **Status · Name/ID · Subnet count · Created · ⋮**. Name shows ID beneath; overflow menu has a single "Show Details".
- [ ] List is **searchable** (name, ID), **sortable** (name, subnet count, created), **filterable** (status), **not paginated** (E5); client-side.
- [ ] **Detail** (full route page, directory form) at `…/shared-file-system/share-networks/$shareNetworkId` shows: Name, ID, Status, Description, Created / Updated timestamps.
- [ ] **Subnets sub-table:** for each subnet (from `share_network_subnets`, ≥ v2.51; on older microversions read the fields off the share-network object — E8) the sub-table shows Share Network Subnet ID · Neutron Network · Neutron Subnet · Availability Zone · CIDR · IP version · Gateway · Network type · ⋮. The Neutron columns show the name with the ID beneath. Each row opens the subnet detail Panel (read from the share network, no extra request), which shows all fields, including MTU, Segmentation ID, and the Neutron network and subnet as name + ID; empty → "No subnets".
- [ ] **Neutron deep-link and names (E2):** each subnet's Neutron network name, in the sub-table and in the subnet detail Panel, links to the Networks scope network detail (`/projects/$projectId/network/networks/$networkId` — **confirm target route at build, O2**), degrading to unlinked text when the Networks scope is absent. The Neutron subnet is name + ID, not linked (no standalone Neutron subnet route). The names come from `getShareNetworkById` (E2); when a name is unresolved the cell shows the ID only, and the detail still loads.
- [ ] **Associated security services:** a read-only list from `sharedFileSystem.listSecurityServices({ shareNetworkId })` (`GET /security-services/detail?share_network_id=<id>`) — Status · Name/ID · Type · DNS IP · Server · Created · ⋮, same columns as the Security Services list (Status first, as in the Shares list — product decision), each row and its "Show Details" open the security-service detail Panel (same fields as §7, including the concealed Password); a security service that isn't on this share network, or whose relation can't be confirmed, shows "Security Service Not Found" in the Panel; empty → "No security services".
- [ ] **Share Servers tab:** a read-only list from `sharedFileSystem.listShareServers({ shareNetworkId })` (`GET /share-servers?share_network_id=<id>`) — Status · ID · Host · Share Network Subnet ID · Updated · ⋮. The tab is always shown; when `share_server:index` is denied it shows the in-tab "Insufficient Permissions" error `Status`; empty → "No Share Servers". Rows and "Show Details" open the share-server detail Panel.
- [ ] **Share-server detail Panel** (on both share-network pages, UX decision 3; its Share Network field is plain text) from `sharedFileSystem.getShareServerById` (`GET /share-servers/{id}`): ID, Status, Host, Share Network (name + ID), Share Network Subnet ID, Backend Identifier, Task State, Source Share Server ID, Auto-Deletable, Security Service Update Support, Created, Updated; `- -` for absent values. When the caller has `share_servers:details` permission (admin-only by default), the backend-specific key/value pairs (null values filtered out) follow at the end of the same list, without a heading; otherwise there are none. A server of another project, or one opened under a share network it does not belong to, shows "Share Server Not Found".
- [ ] **States:** list and detail each handle DataGrid/page-scoped loading, friendly vs filtered-empty, scoped error + retry, unauthorized on 403; nested sub-table/section failures are scoped and do not blank the detail.

**Aurora / Juno implementation notes**

- List toolbar composition identical to sub-issue 3 (no filter facets — Zone 2 is `SearchInput` + pills only).
- Detail layout: `floatingips` directory-form detail (description list + nested tables).
- `listShareNetworks` (`GET /share-networks/detail`), one call for the list; the detail adds the scoped security-services call. Subnet data is already inline on the share-network object (`share_network_subnets`), so no extra subnet call is needed in phase 1.
- **Refresh:** none (E1).

**BRD Reference** — Story §5.1 Story 4 & Story 5 · API §7 · Auth §8.

---

## 7 — Security Services tab — list + detail

**What to build:** The Security Services tab — a DataGrid list (peer tab) plus a single-file detail page showing the LDAP/AD/Kerberos configuration, with the password concealed until Reveal. Handles its own loading / empty / error / unauthorized states.
**Blocked by:** 2 · **Status:** ready-for-agent

**User story:** As a Project Member (Viewer), I want to see my project's security services and open each for its configuration, so that I can understand how access to my shares is authenticated.

**Acceptance Criteria** (from BRD §5.1 Story 6 & Story 7)

- [ ] **List** in the **Security Services tab** at `…/shared-file-system/security-services`. Columns: **Status · Name/ID · Type · DNS IP · Server · Created · ⋮** (Status first, as in the Shares list). Name shows ID beneath; Type tolerates any string; overflow menu has a single "Show Details".
- [ ] List is **searchable** (name, ID), **sortable** (name, type, created), **filterable** by type (E6), **not paginated** (E5); client-side.
- [ ] **Detail** (full route page, single-file form) at `…/shared-file-system/security-services/$securityServiceId` shows: Name, ID, Type, Status, DNS IP (`dns_ip`), Server (`server`), Domain (`domain`), User (`user`), Organizational unit (`ou`, always shown; `- -` when absent), Description, Created / Updated timestamps. The same view opens in the share-network Panel (§6) without the "General Security Service Data" heading, in one column.
- [ ] **Password:** shown concealed, with a Reveal / Hide button. Reveal calls `sharedFileSystem.revealSecurityServicePassword` (E4); Hide discards the value. The password is fetched only on Reveal, is never in the query cache, and the lists and `getSecurityServiceById` never contain it. A service without a password shows `- -` after Reveal. Hide, and closing the Panel, discard the value.
- [ ] Optional absent fields render `- -`.
- [ ] **States:** list and detail each handle loading, friendly vs filtered-empty, scoped error + retry, unauthorized on 403.

**Aurora / Juno implementation notes**

- List toolbar composition identical to sub-issue 3 (Type filter `Select` in Zone 2).
- `listSecurityServices` (`GET /security-services/detail`) for the list; `getSecurityServiceById` for the detail.
- **Security:** the `password` field is dropped at the server (BFF) layer in every response except `revealSecurityServicePassword`, which applies the detail's own checks (`security_service:show`) and returns nothing but the password. Manila returns the password to anyone allowed `security_service:show`, so this adds no access.
- Detail layout: single-file `routers` / `flavors` form.
- **Refresh:** none (E1).

**BRD Reference** — Story §5.1 Story 6 & Story 7 · API §7 · Auth §8.

---

## 8 — Cross-scope deep-links (share network · Neutron · share)

**What to build:** Upgrade the ID cells across the share, share-snapshot Panel and share-network detail views so related resources link straight to their detail pages (or detail Panels) — ID-based, no extra API call; the cross-scope Neutron link degrades to the plain ID when the Networks scope is absent. One link family across several places:
(a) share `share_network_id` → **Share Network** detail (this scope);
(b) share `snapshot_id` → **Share-snapshot** detail (this scope);
(c) share-snapshot `share_id` → **Share** detail (this scope);
(d) share-network subnet `neutron_net_id` → **Network** detail (Networks scope);
(e) share-network → **Security Service** detail (this scope).
**Blocked by:** 4, 5, 6, 7 · **Status:** ready-for-agent

**User story:** (extends Stories 2, 3, 5) As a Project Member (Viewer), I want related IDs to link to their detail pages, so that I can jump between a share, its share network, its snapshots, the Neutron network it reaches, and the security services that protect it.

**Acceptance Criteria** (from BRD §5.1 — deep-link exceptions)

- [ ] **Share → share network:** the share detail's `share_network_id` links to `…/shared-file-system/share-networks/$shareNetworkId`
- [ ] **Share → snapshot / snapshot → share:** the share detail's `snapshot_id` opens the source-snapshot Panel on that share (`…/shares/$shareId?panel=source-snapshot&id=<snapshotId>`); the share-snapshot detail's `share_id` links back to the share detail
- [ ] **Share-network subnet → Neutron network:** the subnet's Neutron network (name, ID beneath) links to the Networks scope network detail (**confirm route at build — O2**); the Neutron subnet is name + ID, not linked
- [ ] **Share network → security service:** each associated security service opens in the share-network Panel
- [ ] Building a deep-link requires only route construction. Intra-scope links show the target's name (ID beneath) from the target's own cached detail query (#1534); the Neutron network shows the name resolved by `getShareNetworkById`, or the ID when unresolved (E2)
- [ ] **Degradation:** the Neutron link renders unlinked (name and ID, or the ID alone) when the `network` catalog entry is missing or the `networks` service is not enabled. Intra-scope links (a)–(c), (e) are always rendered: the user is already inside the scope, so Manila is in the catalog and every target route exists. A referenced object that does not resolve (deleted, or in another project) lands on the target detail's not-found page; one the user may not read lands on the scope's access-denied state. Neither is a broken link, and detecting either up front would need an API call (E2)

**Aurora / Juno implementation notes**

- Model this on the Networks scope's port → router deep-link and the Volumes scope's snapshot → volume deep-link: ID-based route construction, catalog-gated graceful degradation, no data/code coupling — a navigation-only soft dependency.
- Gate the Neutron link on both the `network` catalog entry and the Networks scope being enabled (`enabledServices` / `deniedServices`) in the deployed Aurora build; otherwise render it unlinked. Intra-scope links are unconditional (see the degradation criterion above).

**BRD Reference** — Story §5.1 Story 2 (share-network deep-link) · Story 3 (snapshot ↔ share) · Story 5 (Neutron + security-service) · Out-of-Scope §4 (scoped name resolution) · Dependencies §8 (soft dependency on Networks scope).

---

## Open items roll-up

**Resolved during planning:**

- ~~**Resource placement**~~ → **resolved E7:** one Shared File System scope with **three peer tabs (Shares · Share Networks · Security Services)**; **snapshots and replicas are nested** inside the share detail (not tabs), export locations are nested on the share detail, and security services are nested on the share-network detail. A share-snapshot detail Panel opens on the share detail; replicas have no detail route in phase 1.
- ~~**Refresh mechanism**~~ → **resolved E1:** no refresh in phase 1 (no `refetchInterval`, no SSE, no manual button).
- ~~**Name resolution**~~ → **resolved E2:** ID-based deep-links with graceful degradation; Neutron names resolved in the BFF on the share-network detail only (#1585); intra-scope Manila names from the target's cached detail query (#1534); lists stay plain IDs.
- ~~**tRPC namespace**~~ → **resolved E4:** `sharedFileSystem.*` grouping all resources (Networks/Volumes convention).
- ~~**Snapshots/replicas scoping**~~ → **resolved E7/E8:** scoped server-side via `?share_id=`; the replicas section is always shown (no microversion or `has_replicas` gate).

**Residual (resolve before/at build):**

- **O1 — Dev data shapes (sub-issue 1):** confirm the test project holds the shapes listed in sub-issue 1 — else seed or mock.
- **O2 — Networks scope route shape (sub-issues 6, 8):** confirm the deep-link target for a Neutron network detail (`/projects/$projectId/network/networks/$networkId`) against the read-only Networks scope route when it lands.
- **O3 — Manila catalog registration + presence (sub-issues 1, 2):** ✅ **Resolved.** Manila is deployed in **region-one**. Catalog type: **`sharev2`**, name: **`manilav2`** — confirmed from the live catalog. Use `serviceIndex["sharev2"]?.["manilav2"]` as the nav gate (load-bearing — Manila is absent in most other regions).
- **O4 — Permission policy keys (sub-issue 2):** ✅ **Resolved.** The deployment's policy override was not available, so the policy file uses the upstream Manila (Dalmatian) key names, each mapped to `rule:admin_or_owner`: `share:get_all`, `share:get`, `share_export_location:index`, `share_snapshot:get_all_snapshots`, `share_snapshot:get_snapshot`, `share_replica:get_all`, `share_network:detail`, `share_network:show`, `security_service:detail`, `security_service:show`, and for share servers `share_server:index`, `share_server:show` (SAP's own policy maps both to `context_is_viewer`; `share_server:details` is never used). (The earlier examples `share_snapshot:get_all`, `share_network:get_all` and `security_service:get_all` do not exist upstream.)
- **O5 — Password handling (sub-issue 7):** ✅ **Resolved (#1585).** The `password` field is stripped from every response except `revealSecurityServicePassword`, and it is fetched only on Reveal.
- **O6 — Microversion (sub-issues 1, 2, 4, 6):** ✅ **Resolved.** The region-one deployment supports `2.0`–`2.100`; the BFF pins `2.65` (see E8 for the gates it clears and the corrected `preferred` 2.14 / replication 2.56 thresholds).
- **Non-blocking BRD deferrals (not required for build):** rollout strategy & go-live comms (Q-N1), Aurora core-team sign-off for a new built-in scope (Q-N2), Document Control submitter/target quarter (Q-N4). Carried from the BRD; none block engineering.
