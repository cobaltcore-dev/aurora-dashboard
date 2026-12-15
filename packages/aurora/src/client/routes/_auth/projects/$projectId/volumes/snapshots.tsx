import { createFileRoute, Outlet } from "@tanstack/react-router"
import { msg } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"

// Carries the "Snapshots" crumb for the list and every snapshot detail below it
export const Route = createFileRoute("/_auth/projects/$projectId/volumes/snapshots")({
  staticData: {
    section: "storage",
    service: "volumes",
    crumb: { text: msg`Snapshots` },
  } satisfies RouteInfo,
  component: () => <Outlet />,
})
