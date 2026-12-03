import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"
import { msg } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"

export const Route = createFileRoute("/_auth/projects/$projectId/authorization/role-assignments")({
  staticData: {
    section: "authorization",
    service: "role-assignments",
    crumb: { text: msg`Project Role Assignments` },
  } satisfies RouteInfo,
  beforeLoad: ({ context, params }) => {
    if (
      (context.enabledServices && !context.enabledServices.includes("role-assignments")) ||
      context.deniedServices?.includes("role-assignments")
    ) {
      throw redirect({ to: "/projects/$projectId", params: { projectId: params.projectId } })
    }
  },
  component: Outlet,
})
