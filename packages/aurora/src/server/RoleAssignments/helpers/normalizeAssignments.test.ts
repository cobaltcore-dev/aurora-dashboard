import { describe, expect, it } from "vitest"
import { assignmentSource, normalizeAssignments, paginateAssignments } from "./normalizeAssignments"
import { roleAssignmentListInputSchema } from "../types/roleAssignments"
import type { RoleAssignment } from "../types/roleAssignments"

const grant = (overrides: Partial<RoleAssignment> = {}): RoleAssignment => ({
  role: { id: "reader", name: "Reader" },
  user: { id: "alice", name: "Alice" },
  scope: { project: { id: "p" } },
  links: { assignment: "https://identity/v3/projects/p/users/alice/roles/reader" },
  ...overrides,
})

describe("assignment normalization", () => {
  it("preserves a direct grant and multiple group sources without duplicate origins", () => {
    const group = (id: string) =>
      grant({
        links: {
          assignment: `https://identity/v3/projects/p/groups/${id}/roles/reader`,
          membership: `https://identity/v3/groups/${id}/users/alice`,
        },
      })
    const rows = normalizeAssignments([grant()], [grant(), group("g1"), group("g2"), group("g1")], "users", "p")
    expect(rows).toHaveLength(1)
    expect(rows[0].roles[0].sources.map((source) => source.kind)).toEqual(["direct", "group", "group"])
    expect(rows[0].roles[0].sources.map((source) => source.groupId)).toEqual([undefined, "g1", "g2"])
  })
  it("keeps indirect-only users and does not infer a direct source from effective roles", () => {
    const rows = normalizeAssignments([], [grant({ links: undefined })], "users", "p")
    expect(rows[0].roles[0].sources).toEqual([{ kind: "unknown", incomplete: true }])
  })
  it("preserves inherited group and implied origins together", () => {
    const source = assignmentSource(
      grant({
        role: { id: "reader" },
        scope: { project: { id: "p" }, "OS-INHERIT:inherited_to": "projects" },
        links: {
          assignment: "https://identity/v3/OS-INHERIT/domains/d/groups/g/roles/member/inherited_to_projects",
          prior_role: "https://identity/v3/prior_role/reader/implies/member",
        },
      }),
      true
    )
    expect(source).toEqual({
      kind: "implied",
      groupId: "g",
      originDomainId: "d",
      priorRoleId: "member",
      incomplete: true,
    })
  })
  it("uses non-effective group grants, not expanded user records", () => {
    const directGroup = grant({
      user: undefined,
      group: { id: "g", name: "Team" },
      links: { assignment: "https://identity/v3/projects/p/groups/g/roles/reader" },
    })
    expect(normalizeAssignments([directGroup], [grant()], "groups", "p")).toEqual([
      {
        id: "g",
        name: "Team",
        roles: [{ id: "reader", name: "Reader", sources: [{ kind: "direct", incomplete: false }] }],
      },
    ])
  })
  it("does not include another project or treat descendant-only grants as local grants", () => {
    expect(
      normalizeAssignments(
        [
          grant({ scope: { project: { id: "other" } } }),
          grant({ scope: { project: { id: "p" }, "OS-INHERIT:inherited_to": "projects" } }),
        ],
        [],
        "users",
        "p"
      )
    ).toEqual([])
  })
  it("resolves group names only from returned assignments", () => {
    const group = grant({
      user: undefined,
      group: { id: "g", name: "Team" },
      links: { assignment: "https://identity/v3/projects/p/groups/g/roles/reader" },
    })
    const effective = grant({ links: { assignment: "https://identity/v3/projects/p/groups/g/roles/reader" } })
    expect(normalizeAssignments([group], [effective], "users", "p")[0].roles[0].sources[0].groupName).toBe("Team")
  })
  it("does not return raw Keystone URLs", () => {
    expect(JSON.stringify(normalizeAssignments([grant()], [], "users", "p"))).not.toContain("https://")
  })
  it("does not classify a conflicting effective origin as a direct grant", () => {
    const source = assignmentSource(
      grant({ links: { assignment: "https://identity/v3/projects/other/users/alice/roles/reader" } }),
      true
    )
    expect(source.kind).toBe("unknown")
    expect(source.incomplete).toBe(true)
  })
})

describe("BFF search and pagination", () => {
  const rows = Array.from({ length: 65 }, (_, index) => ({
    id: `id-${index}`,
    name: `Person ${index}`,
    roles: [{ id: index % 2 ? "reader" : "member", sources: [] }],
  }))
  const input = (overrides = {}) =>
    roleAssignmentListInputSchema.parse({ project_id: "p", dataset: "users", ...overrides })
  it("returns 30 rows and the exact filtered count only for complete data", () => {
    const result = paginateAssignments(rows, input({ page: 2 }), true, [])
    expect(result.rows).toEqual(rows.slice(30, 60))
    expect(result.totalCount).toBe(65)
    expect(result.pageCount).toBe(3)
  })
  it("combines case-insensitive name/ID search with OR role filters before pagination", () => {
    const result = paginateAssignments(rows, input({ search: "PERSON 1", roleIds: ["reader"] }), true, [])
    expect(result.rows.map((row) => row.id)).toEqual(["id-1", "id-11", "id-13", "id-15", "id-17", "id-19"])
    expect(paginateAssignments(rows, input({ search: "ID-64" }), true, []).rows[0].id).toBe("id-64")
    expect(result.roleOptions.map((role) => role.id)).toEqual(["member", "reader"])
  })
  it("clamps stale pages and never makes complete-count claims on partial data", () => {
    const result = paginateAssignments(rows, input({ page: 100 }), false, ["collection-incomplete"])
    expect(result.page).toBe(3)
    expect(result.totalCount).toBeUndefined()
    expect(result.loadedCount).toBe(65)
    expect(result.issues).toContain("collection-incomplete")
  })
  it("searches non-selectable role counts while keeping role filters separate", () => {
    const countRows = [
      { id: "alpha", name: "Alice", roles: [{ id: "reader", sources: [] }] },
      {
        id: "beta",
        name: "Bob",
        roles: [
          { id: "reader", sources: [] },
          { id: "member", sources: [] },
        ],
      },
    ]
    expect(
      paginateAssignments(countRows, input({ search: "2", roleIds: ["member"] }), true, []).rows.map((row) => row.id)
    ).toEqual(["beta"])
    const catalog = [{ id: "role-alpha", name: "Reader", roles: [] }]
    expect(
      paginateAssignments(catalog, input({ dataset: "roles", search: "read", roleIds: ["ignored"] }), true, []).rows
    ).toEqual(catalog)
    expect(paginateAssignments(catalog, input({ dataset: "roles", search: "0" }), true, []).rows).toEqual([])
  })
})
