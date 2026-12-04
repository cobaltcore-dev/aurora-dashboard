import { auroraRouter } from "@/server/trpc"
import { roleAssignmentsRouter } from "./roleAssignmentsRouter"
import { buildRoleAssignmentsPermissionRouter } from "./permissionRouter"

export const buildRoleAssignmentsRouters = (policyDir: string) => ({
  roleAssignments: auroraRouter({ ...roleAssignmentsRouter, ...buildRoleAssignmentsPermissionRouter(policyDir) }),
})
