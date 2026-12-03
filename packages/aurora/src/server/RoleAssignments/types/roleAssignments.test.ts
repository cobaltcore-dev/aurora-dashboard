import { describe, expect, it } from "vitest"
import { assignmentCollectionSchema, roleAssignmentListInputSchema, roleAssignmentSchema } from "./roleAssignments"

const assignment = { role: { id: "role-1" }, user: { id: "user-1" }, scope: { project: { id: "project-1" } } }

describe("role assignment contracts", () => {
  it("accepts missing names and optional provenance", () => {
    expect(roleAssignmentSchema.parse(assignment)).toEqual(assignment)
    expect(roleAssignmentSchema.safeParse({ ...assignment, role: { id: "role-1", name: null } }).success).toBe(true)
  })
  it("requires exactly one principal", () => {
    expect(roleAssignmentSchema.safeParse({ ...assignment, user: undefined }).success).toBe(false)
    expect(roleAssignmentSchema.safeParse({ ...assignment, group: { id: "group-1" } }).success).toBe(false)
  })
  it("preserves truncation and pagination information", () => {
    const payload = { role_assignments: [assignment], truncated: true, links: { next: null } }
    expect(assignmentCollectionSchema.parse(payload)).toEqual(payload)
  })
  it("defaults pagination and filters and rejects invalid input", () => {
    expect(roleAssignmentListInputSchema.parse({ project_id: " project-1 ", dataset: "users" })).toEqual({
      project_id: "project-1",
      dataset: "users",
      search: "",
      roleIds: [],
      page: 1,
    })
    for (const input of [
      { page: 0 },
      { page: 1.5 },
      { search: "x".repeat(201) },
      { roleIds: [""] },
      { project_id: "" },
    ]) {
      expect(
        roleAssignmentListInputSchema.safeParse({ project_id: "project-1", dataset: "users", ...input }).success
      ).toBe(false)
    }
  })
})
