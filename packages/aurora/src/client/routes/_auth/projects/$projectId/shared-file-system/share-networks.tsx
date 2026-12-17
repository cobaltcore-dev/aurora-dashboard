import { createFileRoute, Outlet } from "@tanstack/react-router"
import { msg } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"

// Carries the "Share Networks" crumb for the list and every share network detail below it
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/share-networks")({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    crumb: { text: msg`Share Networks` },
  } satisfies RouteInfo,
  component: () => <Outlet />,
})
