import { createFileRoute } from "@tanstack/react-router"
import { msg } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { IdentityRoleAssignmentDetails } from "../-components/IdentityRoleAssignmentDetails"
import { roleAssignmentSearchSchema } from "../-roleAssignmentSearch"

export const Route = createFileRoute("/_auth/projects/$projectId/authorization/role-assignments/groups/$groupId")({
  staticData: {
    section: "authorization",
    service: "role-assignments",
    crumb: { text: msg`Group Details` },
  } satisfies RouteInfo,
  validateSearch: roleAssignmentSearchSchema,
  component: GroupDetailsPage,
})

function GroupDetailsPage() {
  const { projectId, groupId } = Route.useParams()
  return (
    <IdentityRoleAssignmentDetails
      projectId={projectId}
      principalId={groupId}
      principalType="group"
      routeId={Route.id}
    />
  )
}
