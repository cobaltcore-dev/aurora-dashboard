import path from "node:path"
import { describe, expect, it, vi } from "vitest"
import type { AuroraPortalContext } from "@/server/context"
import { auroraRouter, createCallerFactory } from "@/server/trpc"
import { buildRoleAssignmentsPermissionRouter } from "./permissionRouter"

const policyDir = path.resolve(import.meta.dirname, "../../../../../../apps/dashboard/src/policies")

function context(role: string): AuroraPortalContext {
  const session = {
    getToken: () => ({
      tokenData: {
        roles: [{ id: role, name: role }],
        project: { id: "p", name: "Project", domain: { id: "d", name: "Domain" } },
      },
    }),
  }
  return {
    validateSession: () => true,
    rescopeSession: async () => session,
    openstack: session,
  } as unknown as AuroraPortalContext
}

describe("Identity canUser advisory checks", () => {
  it("does not log policy traces for ordinary allowed or denied checks", async () => {
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {})
    try {
      const factory = createCallerFactory(auroraRouter(buildRoleAssignmentsPermissionRouter(policyDir)))
      for (const role of ["admin", "member"]) {
        await factory(context(role)).canUser({
          project_id: "p",
          permission: ["identity:assignments:list", "identity:roles:list"],
        })
      }
      expect(consoleLog).not.toHaveBeenCalled()
    } finally {
      consoleLog.mockRestore()
    }
  })
  it("uses the existing permission infrastructure for the supplied Identity policy", async () => {
    const factory = createCallerFactory(auroraRouter(buildRoleAssignmentsPermissionRouter(policyDir)))
    expect(
      await factory(context("admin")).canUser({
        project_id: "p",
        permission: ["identity:assignments:list", "identity:roles:list"],
      })
    ).toEqual([true, true])
    expect(
      await factory(context("member")).canUser({
        project_id: "p",
        permission: ["identity:assignments:list", "identity:roles:list"],
      })
    ).toEqual([false, false])
  })
  it("does not prevent server startup for consumers without identity.json", async () => {
    const router = auroraRouter(buildRoleAssignmentsPermissionRouter("/missing-policy-directory"))
    await expect(
      createCallerFactory(router)(context("admin")).canUser({ project_id: "p", permission: "identity:roles:list" })
    ).rejects.toThrow('Policy file "identity.json" not found')
  })
  it("rejects unrelated permissions and exposes no mutations", async () => {
    const router = auroraRouter(buildRoleAssignmentsPermissionRouter(policyDir))
    const caller = createCallerFactory(router)(context("admin"))
    await expect(
      caller.canUser({ project_id: "p", permission: "images:create" as "identity:roles:list" })
    ).rejects.toThrow()
    expect(router._def.procedures.canUser._def.type).toBe("query")
  })
})
