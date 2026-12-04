import { createFileRoute, Outlet } from "@tanstack/react-router"
import { msg } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"

// Carries the "Shares" crumb for the list and every share detail below it, as the other two tabs do
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/shares")({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    crumb: { text: msg`Shares` },
  } satisfies RouteInfo,
  component: () => <Outlet />,
})
