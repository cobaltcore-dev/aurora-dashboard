import { createFileRoute } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import { ResourceList } from "../-components/ResourceList"
import { volumeSearchSchema } from "../-utils/list"
import type { RouteInfo } from "@/client/routes/routeInfo"

export const Route = createFileRoute("/_auth/projects/$projectId/volumes/snapshots/")({
  staticData: {
    section: "storage",
    service: "volumes",
    analytics: { name: "volume.snapshots.list" },
  } satisfies RouteInfo,
  validateSearch: (search) =>
    volumeSearchSchema
      .pick({ page: true, search: true, sortBy: true, sortDirection: true, status: true })
      .parse(search),
  head: () => ({ meta: [{ title: t`Snapshots` }] }),
  component: () => <ResourceList projectId={Route.useParams().projectId} snapshots />,
})
