import { z } from "zod"
import { auroraRouter, createCallerFactory, projectScopedProcedure, projectScopedInputSchema } from "@/server/trpc"
import { createPermissionRouter } from "@/server/policies/createPermissionRouter"

const mappings = {
  "identity:assignments:list": { engine: "identity", rule: "identity:list_role_assignments" },
  "identity:roles:list": { engine: "identity", rule: "identity:list_roles" },
} as const

const permissionSchema = z.enum(["identity:assignments:list", "identity:roles:list"])

export function buildRoleAssignmentsPermissionRouter(policyDir: string) {
  // Optional feature: a consumer without identity.json must still be able to start Aurora.
  // Load the existing permission infrastructure only when its advisory query is requested.
  const buildCaller = () =>
    createCallerFactory(
      auroraRouter(
        createPermissionRouter({
          policyDir,
          engines: { identity: { fileName: "identity.json" } },
          mappings,
        })
      )
    )
  let callerFactory: ReturnType<typeof buildCaller> | undefined
  return {
    canUser: projectScopedProcedure
      .input(
        projectScopedInputSchema.extend({
          permission: z.union([permissionSchema, z.array(permissionSchema)]),
        })
      )
      .query(async ({ ctx, input }) => {
        callerFactory ??= buildCaller()
        return callerFactory(ctx).canUser(input)
      }),
  }
}
