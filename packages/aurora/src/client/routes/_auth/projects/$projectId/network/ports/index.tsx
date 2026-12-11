import { createFileRoute } from "@tanstack/react-router"
import { z } from "zod"
import { t } from "@lingui/core/macro"
import { useLingui } from "@lingui/react/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { Ports } from "./-components/PortsList"

const portsSearchFields = {
  search: z.string().optional(),
  status: z.string().optional(),
  network: z.string().optional(),
  sortBy: z.enum(["name", "status", "device_owner", "network", "fixed_ip_v4", "fixed_ip_v6"]).optional(),
  sortDirection: z.enum(["asc", "desc"]).optional(),
  page: z.number().int().positive().optional(),
}

const portsSearchSchema = z.looseObject(portsSearchFields)

export type PortsSearchParams = z.infer<typeof portsSearchSchema>

export const Route = createFileRoute("/_auth/projects/$projectId/network/ports/")({
  staticData: {
    section: "network",
    service: "ports",
    analytics: {
      name: "network.ports.list",
    },
  } satisfies RouteInfo,
  validateSearch: (search) => {
    const result = portsSearchSchema.safeParse(search)
    if (result.success) return result.data
    return {
      ...search,
      search: portsSearchFields.search.safeParse(search.search).success ? search.search : undefined,
      status: portsSearchFields.status.safeParse(search.status).success ? search.status : undefined,
      network: portsSearchFields.network.safeParse(search.network).success ? search.network : undefined,
      sortBy: portsSearchFields.sortBy.safeParse(search.sortBy).success ? search.sortBy : undefined,
      sortDirection: portsSearchFields.sortDirection.safeParse(search.sortDirection).success
        ? search.sortDirection
        : undefined,
      page: portsSearchFields.page.safeParse(search.page).success ? (search.page as number) : undefined,
    }
  },
  head: () => ({ meta: [{ title: t`Fixed IPs / Ports` }] }),
  component: RouteComponent,
})

function RouteComponent() {
  const { t } = useLingui()
  const { projectId } = Route.useParams()

  return (
    <>
      <ContentHeader title={t`Fixed IPs / Ports`} projectId={projectId} />
      {/* Remount on project change, so the previous project's ports are not shown while the new list loads */}
      <Ports key={projectId} project={projectId} />
    </>
  )
}
