import { createFileRoute } from "@tanstack/react-router"
import { msg } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { IdentityRoleAssignmentDetails } from "../-components/IdentityRoleAssignmentDetails"
import { roleAssignmentSearchSchema } from "../-roleAssignmentSearch"

export const Route = createFileRoute("/_auth/projects/$projectId/authorization/role-assignments/users/$userId")({
  staticData: {
    section: "authorization",
    service: "role-assignments",
    crumb: { text: msg`User Details` },
  } satisfies RouteInfo,
  validateSearch: roleAssignmentSearchSchema,
  component: UserDetailsPage,
})

function UserDetailsPage() {
  const { projectId, userId } = Route.useParams()
  return (
    <IdentityRoleAssignmentDetails projectId={projectId} principalId={userId} principalType="user" routeId={Route.id} />
  )
}
