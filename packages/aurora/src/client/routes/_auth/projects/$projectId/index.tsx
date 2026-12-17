import { createFileRoute, useLoaderData, useNavigate } from "@tanstack/react-router"
import { Card, Stack } from "@cloudoperators/juno-ui-components"
import { getServiceIndex } from "@/server/Authentication/helpers"
import { Trans } from "@lingui/react/macro"
import { useLingui } from "@lingui/react/macro"
import { useRouteContext } from "@tanstack/react-router"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { Slot } from "@/client/components/Slot"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { hasServiceByName } from "@/client/utils/serviceCatalog"
import { STORAGE_PROVIDER, STORAGE_TYPE_BY_PROVIDER } from "@/client/utils/storageProviders"
import { findCinderService } from "@/types/volume"
import { hasManilaService } from "@/types/sharedFileSystem"
import { useVolumePermissions } from "@/client/hooks/useVolumePermissions"
import { hasAnyLandscapeService } from "@/types/kubernetes"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"

export const Route = createFileRoute("/_auth/projects/$projectId/")({
  staticData: {
    analytics: {
      name: "projects.detail",
    },
  } satisfies RouteInfo,
  component: RouteComponent,
})

interface ServiceCardProps {
  group: string
  label: string
  to: string
  service: string
}

function ServiceCard({ group, label, to, service }: ServiceCardProps) {
  const navigate = useNavigate()
  const { slots } = useRouteContext({ strict: false })

  return (
    <Card
      onClick={() => navigate({ to: to as never })}
      className="flex min-h-40 flex-col gap-4 px-3 pt-2 pb-3"
      data-testid="service-card"
    >
      <div className="flex min-w-0 flex-col">
        <p className="text-theme-light text-xs leading-5 font-medium">{group}</p>
        <div className="flex items-center gap-2">
          <p className="text-theme-high text-lg leading-7 font-bold" data-testid="service-card-label">
            {label}
          </p>
          {slots?.serviceBadge && <Slot component={slots.serviceBadge} useShadowDOM={false} currentService={service} />}
        </div>
      </div>
      <div className="flex-1" />
    </Card>
  )
}

function RouteComponent() {
  const { crumbProject, availableServices, projectId, description } = useLoaderData({
    from: "/_auth/projects/$projectId",
  })
  const { t } = useLingui()
  const { enabledServices, deniedServices, serviceExtensions } = useRouteContext({ strict: false })
  const volumePermissions = useVolumePermissions(projectId, Boolean(findCinderService(availableServices ?? [])))
  const sharedFileSystemPermissions = useSharedFileSystemPermissions(
    projectId,
    hasManilaService(availableServices ?? [])
  )
  // Deny always wins and applies even without an allow/enabled list (deny-only). See buildNavSections.
  const isEnabled = (service: string) =>
    (!enabledServices || enabledServices.includes(service)) && !deniedServices?.includes(service)

  const serviceIndex = getServiceIndex(availableServices ?? [])
  const base = `/projects/${projectId}`

  const cards: ServiceCardProps[] = []

  if (serviceIndex["image"]?.["glance"] && isEnabled("images"))
    cards.push({ group: t`Compute`, label: t`Images`, to: `${base}/compute/images`, service: "images" })
  if (serviceIndex["compute"]?.["nova"] && isEnabled("flavors"))
    cards.push({ group: t`Compute`, label: t`Flavors`, to: `${base}/compute/flavors`, service: "flavors" })
  if (serviceIndex["compute"]?.["nova"] && isEnabled("instances"))
    cards.push({ group: t`Compute`, label: t`Instances`, to: `${base}/compute/instances`, service: "instances" })
  if (serviceIndex["compute"]?.["nova"] && isEnabled("keypairs"))
    cards.push({ group: t`Compute`, label: t`SSH Key Pairs`, to: `${base}/compute/ssh-key-pairs`, service: "keypairs" })
  if (serviceIndex["network"]) {
    if (isEnabled("networks"))
      cards.push({
        group: t`Network`,
        label: t`Networks`,
        to: `${base}/network/networks`,
        service: "networks",
      })
    if (isEnabled("securitygroups"))
      cards.push({
        group: t`Network`,
        label: t`Security Groups`,
        to: `${base}/network/securitygroups`,
        service: "securitygroups",
      })
    if (isEnabled("floatingips"))
      cards.push({
        group: t`Network`,
        label: t`Floating IPs`,
        to: `${base}/network/floatingips`,
        service: "floatingips",
      })
    if (isEnabled("routers"))
      cards.push({
        group: t`Network`,
        label: t`Routers`,
        to: `${base}/network/routers`,
        service: "routers",
      })
    if (isEnabled("ports"))
      cards.push({
        group: t`Network`,
        label: t`Fixed IPs / Ports`,
        to: `${base}/network/ports`,
        service: "ports",
      })
  }
  if (hasServiceByName(serviceIndex, STORAGE_PROVIDER.SWIFT) && isEnabled("containers"))
    cards.push({
      group: t`Storage`,
      label: t`Object Storage (Swift)`,
      to: `${base}/storage/${STORAGE_PROVIDER.SWIFT}/${STORAGE_TYPE_BY_PROVIDER[STORAGE_PROVIDER.SWIFT]}`,
      service: "containers",
    })
  if (hasServiceByName(serviceIndex, STORAGE_PROVIDER.CEPH) && isEnabled("ceph-containers"))
    cards.push({
      group: t`Storage`,
      label: t`Object Storage (Ceph)`,
      to: `${base}/storage/${STORAGE_PROVIDER.CEPH}/${STORAGE_TYPE_BY_PROVIDER[STORAGE_PROVIDER.CEPH]}`,
      service: "ceph-containers",
    })
  if (
    hasManilaService(availableServices ?? []) &&
    isEnabled("shared-file-system") &&
    sharedFileSystemPermissions.canListAny
  ) {
    cards.push({
      group: t`Storage`,
      label: t`Shared File System`,
      to: `${base}/shared-file-system`,
      service: "shared-file-system",
    })
  }

  if (
    findCinderService(availableServices ?? []) &&
    isEnabled("volumes") &&
    (volumePermissions.canListVolumes || volumePermissions.canListSnapshots)
  ) {
    cards.push({ group: t`Storage`, label: t`Volumes`, to: `${base}/volumes`, service: "volumes" })
  }

  if (serviceIndex["key-manager"]?.["barbican"] && isEnabled("key-manager"))
    cards.push({
      group: t`Authorization`,
      label: t`Key Manager`,
      to: `${base}/authorization/key-manager/secrets`,
      service: "key-manager",
    })

  if (hasAnyLandscapeService(availableServices ?? []) && isEnabled("kubernetes"))
    cards.push({ group: t`Containers`, label: t`Kubernetes`, to: `${base}/kubernetes`, service: "kubernetes" })

  for (const extension of serviceExtensions ?? []) {
    // if the extension's service is in the catalog and enabled, display a card for it
    if (
      serviceIndex[extension.serviceType]?.[extension.serviceName] &&
      (!enabledServices || enabledServices.includes(extension.serviceType)) &&
      !deniedServices?.includes(extension.serviceType)
    )
      cards.push({
        group: t`Services`,
        label: extension.label,
        to: `/projects/${projectId}/services/${extension.serviceType}`,
        service: extension.serviceType,
      })
  }

  return (
    <Stack direction="vertical">
      <ContentHeader title={crumbProject?.name ?? t`Project`} projectId={projectId} description={description} />
      {cards.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {cards.map((card) => (
            <ServiceCard key={card.to} {...card} />
          ))}
        </div>
      ) : (
        <p className="text-theme-light text-sm">
          <Trans>No services available for this project.</Trans>
        </p>
      )}
    </Stack>
  )
}
