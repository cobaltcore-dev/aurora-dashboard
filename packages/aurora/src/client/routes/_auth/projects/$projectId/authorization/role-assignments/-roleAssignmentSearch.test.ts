import { describe, expect, it } from "vitest"
import { roleAssignmentSearchSchema } from "./-roleAssignmentSearch"

describe("shareable role assignment URL state", () => {
  it("defaults invalid or absent state safely", () => {
    expect(roleAssignmentSearchSchema.parse({ tab: "invalid", page: -2 })).toEqual({
      tab: "users",
      page: 1,
      search: "",
      roleIds: [],
    })
  })
  it("restores tabs, search, filters and pagination from the URL", () => {
    expect(
      roleAssignmentSearchSchema.parse({ tab: "groups", search: " Team ", roleIds: ["reader"], page: "2" })
    ).toEqual({ tab: "groups", search: " Team ", roleIds: ["reader"], page: 2 })
  })
  it("preserves a trailing space for multiword search editing", () => {
    expect(roleAssignmentSearchSchema.parse({ search: "Alice " }).search).toBe("Alice ")
  })
})
