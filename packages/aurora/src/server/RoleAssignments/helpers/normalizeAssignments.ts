import type {
  AssignmentListRow,
  AssignmentRole,
  AssignmentSource,
  RoleAssignment,
  RoleAssignmentListInput,
  RoleAssignmentListResult,
  AssignmentListIssue,
} from "../types/roleAssignments"

/** Keystone grant links describe origin, not an application navigation target. */
function grantOrigin(assignment: RoleAssignment) {
  const link = assignment.links?.assignment
  if (!link) return undefined
  try {
    const pathname = new URL(link, "https://identity.invalid/").pathname
    const match = pathname.match(
      /\/(OS-INHERIT\/)?(projects|domains)\/([^/]+)\/(users|groups)\/([^/]+)\/roles\/([^/]+)(\/inherited_to_projects)?$/
    )
    if (!match) return undefined
    return {
      inherited: Boolean(match[1] || match[7]),
      scopeKind: match[2],
      scopeId: decodeURIComponent(match[3]),
      principalKind: match[4],
      principalId: decodeURIComponent(match[5]),
      roleId: decodeURIComponent(match[6]),
    }
  } catch {
    return undefined
  }
}

export function assignmentSource(assignment: RoleAssignment, effective: boolean): AssignmentSource {
  const origin = grantOrigin(assignment)
  const inherited = Boolean(assignment.scope["OS-INHERIT:inherited_to"] || origin?.inherited)
  const groupId = origin?.principalKind === "groups" ? origin.principalId : undefined
  const implied = Boolean(assignment.links?.prior_role || (origin && origin.roleId !== assignment.role.id))
  const principal = assignment.user ?? assignment.group
  const localOrigin = origin?.scopeKind === "projects" && origin.scopeId === assignment.scope.project?.id
  const direct =
    localOrigin &&
    !inherited &&
    !implied &&
    !groupId &&
    origin?.principalKind === "users" &&
    origin.principalId === principal?.id
  const directGroup = localOrigin && !inherited && !implied && assignment.group && groupId === assignment.group.id
  const provenDirect =
    direct || directGroup || (!effective && !inherited && !implied && !origin && !assignment.links?.membership)
  const kind: AssignmentSource["kind"] = implied
    ? "implied"
    : inherited
      ? "inherited"
      : groupId && assignment.user
        ? "group"
        : provenDirect
          ? "direct"
          : "unknown"
  return {
    kind,
    ...(groupId && assignment.user ? { groupId } : {}),
    ...(inherited && origin?.scopeKind === "projects" ? { originProjectId: origin.scopeId } : {}),
    ...(inherited && origin?.scopeKind === "domains" ? { originDomainId: origin.scopeId } : {}),
    ...(implied && origin && origin.roleId !== assignment.role.id ? { priorRoleId: origin.roleId } : {}),
    // A prior-role link does not establish the whole implication chain.
    incomplete:
      implied || kind === "unknown" || (inherited && !origin) || (!inherited && Boolean(origin) && !localOrigin),
  }
}

export function normalizeAssignments(
  direct: RoleAssignment[],
  effective: RoleAssignment[],
  dataset: "users" | "groups",
  projectId: string
): AssignmentListRow[] {
  const rows = new Map<string, AssignmentListRow>()
  const rolesByPrincipal = new Map<string, Map<string, AssignmentRole>>()
  const sourcesByRole = new Map<AssignmentRole, Set<string>>()
  const add = (assignment: RoleAssignment, isEffective: boolean) => {
    if (assignment.scope.project?.id !== projectId) return
    const principal = dataset === "users" ? assignment.user : assignment.group
    if (!principal) return
    // A stored inherited grant applies to descendants, not to its origin project.
    if (!isEffective && assignment.scope["OS-INHERIT:inherited_to"]) return
    let row = rows.get(principal.id)
    if (!row) {
      row = { id: principal.id, name: principal.name || undefined, roles: [] }
      rows.set(principal.id, row)
      rolesByPrincipal.set(principal.id, new Map())
    }
    row.name ||= principal.name || undefined
    const principalRoles = rolesByPrincipal.get(principal.id)!
    let role = principalRoles.get(assignment.role.id)
    if (!role) {
      role = { id: assignment.role.id, name: assignment.role.name || undefined, sources: [] }
      row.roles.push(role)
      principalRoles.set(role.id, role)
      sourcesByRole.set(role, new Set())
    }
    role.name ||= assignment.role.name || undefined
    const source = assignmentSource(assignment, isEffective)
    const sourceKey = JSON.stringify(source)
    const sourceKeys = sourcesByRole.get(role)!
    if (!sourceKeys.has(sourceKey)) {
      sourceKeys.add(sourceKey)
      role.sources.push(source)
    }
  }
  direct.forEach((assignment) => add(assignment, false))
  if (dataset === "users") effective.forEach((assignment) => add(assignment, true))
  const groupNames = new Map(
    direct.filter((assignment) => assignment.group).map((assignment) => [assignment.group!.id, assignment.group!.name])
  )
  for (const row of rows.values()) {
    row.roles.sort(byName)
    for (const role of row.roles)
      for (const source of role.sources) {
        if (source.groupId) source.groupName = groupNames.get(source.groupId) || undefined
      }
  }
  return [...rows.values()].sort(byName)
}

function byName(a: { id: string; name?: string }, b: { id: string; name?: string }) {
  return (a.name || a.id).localeCompare(b.name || b.id) || a.id.localeCompare(b.id)
}

export function paginateAssignments(
  rows: AssignmentListRow[],
  input: RoleAssignmentListInput,
  complete: boolean,
  issues: AssignmentListIssue[]
): RoleAssignmentListResult {
  const options = new Map<string, Pick<AssignmentRole, "id" | "name">>()
  rows.forEach((row) => row.roles.forEach((role) => options.set(role.id, { id: role.id, name: role.name })))
  const term = input.search.toLocaleLowerCase()
  const selectedRoles = new Set(input.dataset === "roles" ? [] : input.roleIds)
  const matchesSearch = (row: AssignmentListRow) => {
    if (!term) return true
    // Search non-selectable visible values; role assignments themselves have a dedicated filter.
    const values = [row.id, row.name, ...(input.dataset === "roles" ? [] : [String(row.roles.length)])]
    return values.some((value) => value?.toLocaleLowerCase().includes(term))
  }
  const filtered = rows.filter(
    (row) => matchesSearch(row) && (!selectedRoles.size || row.roles.some((role) => selectedRoles.has(role.id)))
  )
  const pageCount = Math.max(1, Math.ceil(filtered.length / 30))
  const page = Math.min(input.page, pageCount)
  return {
    rows: filtered.slice((page - 1) * 30, page * 30),
    roleOptions: [...options.values()].sort(byName),
    complete,
    totalCount: complete ? filtered.length : undefined,
    loadedCount: rows.length,
    filteredCount: filtered.length,
    page,
    pageCount,
    issues,
  }
}
