import { createFileRoute } from "@tanstack/react-router"
import { useLingui } from "@lingui/react/macro"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { RoleAssignmentListContainer } from "./-components/RoleAssignmentListContainer"
import { roleAssignmentSearchSchema } from "./-roleAssignmentSearch"

export const Route = createFileRoute("/_auth/projects/$projectId/authorization/role-assignments/")({
  staticData: {
    section: "authorization",
    service: "role-assignments",
  } satisfies RouteInfo,
  validateSearch: roleAssignmentSearchSchema,
  component: RoleAssignmentsPage,
})

function RoleAssignmentsPage() {
  const { t } = useLingui()
  const { projectId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <>
      <ContentHeader title={t`Project Role Assignments`} projectId={projectId} />
      <RoleAssignmentListContainer
        projectId={projectId}
        search={search}
        onShowDetails={(principalType, principalId) => {
          if (principalType === "group") {
            void navigate({
              to: "/projects/$projectId/authorization/role-assignments/groups/$groupId",
              params: { projectId, groupId: principalId },
              search,
            })
          } else {
            void navigate({
              to: "/projects/$projectId/authorization/role-assignments/users/$userId",
              params: { projectId, userId: principalId },
              search,
            })
          }
        }}
        onSearchChange={(next) => {
          void navigate({ search: next, replace: true })
        }}
      />
    </>
  )
}
