import { createFileRoute, Outlet } from "@tanstack/react-router"
import { msg } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"

// Carries the "Security Services" crumb for the list and every security service detail below it
export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/security-services")({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    crumb: { text: msg`Security Services` },
  } satisfies RouteInfo,
  component: () => <Outlet />,
})
