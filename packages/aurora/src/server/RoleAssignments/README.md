# Project Role Assignments — read-only lists and details

The implementation includes Users, Groups and Roles lists (#1550), plus the requested read-only user/group detail views from #1554 and role definition details in the selected project context. Grant/revoke operations, directory administration, membership management and optional service/access-level/C/D/I metadata are not implemented.

## Reads and data processing

- `roleAssignments.list` is a tRPC query. All resource requests to Keystone use GET with the authenticated project-scoped session. No automatic scope escalation is performed.
- Users combine non-effective and effective `role_assignments` collections, explicitly filtered by `scope.project.id`, with `include_names=true`. Groups use non-effective group grants. Roles use `GET /v3/roles`, retaining global definitions and definitions from the selected project's domain.
- The BFF follows returned collection links, validates responses, normalizes sources, searches non-selectable visible values (name/ID and the Users/Groups role count), applies OR role filters, then slices the result into 30-record pages. The Roles catalog supports name/ID search without assignment filters. No BFF collection cache is introduced. Page/filter/search changes can therefore retrieve the upstream collections again.
- Identity catalog endpoints are normalized to API v3, including unversioned URLs and prefixed deployments, without changing the token scope. Failed reads retain the HTTP status in a safe error message, not upstream bodies or credentials.
- List presentation follows the Juno DataGrid header composition: filters/search and count/last-successful-fetch time have separate toolbars. Users have separate Name and ID columns; Groups place the ID below the name. Lists show only the distinct role count. Role names and available provenance are shown in the identity details, not in list rows.
- Every dataset uses Juno's standard `Search…` placeholder, with a programmatic accessible name and no extra visible search label. Selectable roles use the filter controls; free text is searched in the BFF, not locally in the browser.
- Pagination URLs must stay on the same endpoint and collection. Project and query-mode filters are reapplied. Cross-project assignment records are rejected. Raw provenance URLs never become browser links or BFF navigation destinations.
- Iteration is bounded by 1,000 upstream pages and 100,000 records per collection. A repeated link, an exhausted bound, truncation, or missing completeness information yields an incomplete result, not an exact total. Search/filtering on such data is explicitly labeled as limited to loaded records.
- Reads share a technical 30-second deadline and propagate client-disconnect cancellation. This follows Aurora's existing read-request default, not a deployment performance SLA. Validate this default in DevStack before treating it as production-ready.
- The UI fetches on opening, list-state changes and browser reload. There is no refresh button, polling or focus/reconnect refetch. Last successful fetch time stays visible during background refetch; failures label retained data as stale. Error retry remains available.
- User/group rows open details by click or keyboard. No row-action/hamburger menus or custom Back buttons are rendered; breadcrumbs and browser history remain available. Details use a DescriptionList for name/own copyable ID/count and a DataGrid for roles and sources, with Images-style headers and scoped states.
- Role names in the Roles catalog and identity-detail role tables link to the read-only role definition page. Role IDs in identity-detail tables are copyable in their separate ID column; copy controls are never nested in navigation links. The Roles catalog remains free of copy controls.

## Authorization

Stakeholder clarification on 2026-12-03 permits reuse of the existing `canUser` infrastructure as an **advisory UI check**. This supersedes the earlier draft's exclusion of a local Identity permission router, but does not make local policy evaluation authoritative for Keystone.

`roleAssignments.canUser` uses a consumer-provided `identity.json`. It is loaded lazily, so consumers without this optional policy file can still start Aurora. A missing/negative advisory check does not suppress actual authenticated reads or produce a generic UI warning when actual reads succeed. Keystone independently authorizes each request. No write permissions are queried.

Routine `canUser` checks use the policy engine's quiet default. The shared factory no longer forces verbose ALLOWED/DENIED evaluation traces into the server console; errors and missing-rule warnings remain intact.

The dashboard's sample `identity.json` contains the read rules from Keystone stable/2025.2, verified against:

- https://github.com/openstack/keystone/blob/stable/2025.2/keystone/common/policies/base.py
- https://github.com/openstack/keystone/blob/stable/2025.2/keystone/common/policies/role_assignment.py
- https://github.com/openstack/keystone/blob/stable/2025.2/keystone/common/policies/role.py

This sample is **not** evidence of the deployed policy configuration. The local factory does not reproduce every target-dependent Keystone check or scope-enforcement setting. Endpoint/token compatibility and allowed/denied outcomes still require #1543 verification. The resource query never uses this policy as a server-side authorization gate.

## Provenance and limitations

- Distinct direct, group-derived, inherited and implied sources of the same role are retained. Exact duplicate sources are collapsed.
- Non-effective records establish stored grants. Effective records alone do not establish a direct grant without supporting origin information.
- Keystone assignment links identify group, source project/domain and prior-role IDs. Group names are resolved only from already returned assignment records; no per-row directory lookups are made.
- Prior-role information does not establish the complete implication chain. The BFF retains its incomplete flag, but known implied sources show only “Implied by Role ROLENAME” (ID fallback), without a repeated “Implied” heading or generic source warning. Unknown sources and incomplete collections retain scoped feedback.
- The Groups list and group details cover direct grants in the selected project, not inherited grants originating elsewhere. The blanket inheritance-warning banner was removed at stakeholder request; this does not add inherited-group retrieval or claim full indirect-group coverage. Group details label their role section **Direct Project Roles**. The group dataset is not reconstructed from effective user expansion.
- A 403 for either direct or effective Users reads preserves the other successful collection with explicit partial-access feedback. Network, schema, cancellation and other failures are errors, never empty collections.
- Effective roles are not an inventory of all permitted service actions.

## Identity-detail access

- `getGroupDetails` first retrieves selected-project assignments filtered to the group ID. It validates every returned project/principal pair and establishes a direct project relationship before querying `GET /v3/groups/{id}`.
- `getUserDetails` independently retrieves direct/effective selected-project assignments filtered to the user ID, retaining indirect-only users and distinct role sources. Only an established relationship permits `GET /v3/users/{id}`.
- Empty complete collections yield missing/not-related feedback; incomplete collections cannot establish absence. Unrelated deep links, mismatched records and path-syntax IDs cannot trigger arbitrary directory reads.
- Group/user lookup authorization remains independent of assignment access. Only name and ID are returned from the directory response; additional identity fields are not exposed. Denied/missing/failed lookups preserve allowed assignment information with scoped feedback. Session expiry/cancellation is not swallowed as missing metadata.
- Actual collection/provenance limitations appear in the affected detail section. Loss of project relationship or read access hides cached detail data.
- Implied prior-role names link to role details only after an actual readable, project-applicable definition is found. Resolution uses one bounded catalog read for all prior-role IDs, not per-source requests. Optional catalog refusals/failures leave the source as plain text; expiry and client cancellation still propagate.
- `getRoleDetails` reads `GET /v3/roles/{id}` with the current project-scoped session. It validates the returned ID and allows only global definitions or definitions from the selected project's domain, matching the Roles catalog contract. The read-only page shows name, copyable ID, description and domain scope; it does not infer service permissions or retrieve an implication graph. No privilege escalation is introduced.

## Remaining verification

Run #1543–#1545 against the real DevStack endpoint, token scopes, known project fixtures and deployed limits. Mock/unit tests do not establish collection completeness, deployment compatibility, inherited-group coverage, or release readiness. No environment-verification gate or feature-specific sign-in flow is added.
