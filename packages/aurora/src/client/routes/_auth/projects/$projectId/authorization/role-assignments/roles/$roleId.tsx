import { createFileRoute } from "@tanstack/react-router"
import { msg } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { RoleDetails } from "../-components/RoleDetails"
import { roleAssignmentSearchSchema } from "../-roleAssignmentSearch"

export const Route = createFileRoute("/_auth/projects/$projectId/authorization/role-assignments/roles/$roleId")({
  staticData: {
    section: "authorization",
    service: "role-assignments",
    crumb: { text: msg`Role Details` },
  } satisfies RouteInfo,
  validateSearch: roleAssignmentSearchSchema,
  component: RoleDetailsPage,
})

function RoleDetailsPage() {
  const { projectId, roleId } = Route.useParams()
  return <RoleDetails projectId={projectId} roleId={roleId} routeId={Route.id} />
}
