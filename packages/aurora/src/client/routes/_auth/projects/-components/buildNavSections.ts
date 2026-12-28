import { getServiceIndex } from "@/server/Authentication/helpers"
import { t } from "@lingui/core/macro"
import type { NavigateFn } from "@tanstack/react-router"
import type { ServiceExtension } from "@/client/AuroraApp"
import { hasServiceByName } from "@/client/utils/serviceCatalog"
import { STORAGE_PROVIDER, STORAGE_TYPE_BY_PROVIDER } from "@/client/utils/storageProviders"
import { findCinderService } from "@/types/volume"
import { hasAnyLandscapeService } from "@/types/kubernetes"
import { hasManilaService } from "@/types/sharedFileSystem"

export type NavItem = {
  service: string
  label: string
  navigate: (navigateFn: NavigateFn) => void
  params: Record<string, string>
  /** Child pages shown nested below this item. */
  children?: NavChildItem[]
}

export type NavChildItem = NavItem & {
  /** Route ID prefix that marks this child (and its detail pages) as active. */
  routeId: string
}

const childItem = (
  projectId: string,
  service: string,
  label: string,
  navigate: NavItem["navigate"],
  routeId: string
): NavChildItem => ({ service, label, navigate, params: { projectId }, routeId })

export type NavSection = {
  section: string
  label: string
  services: NavItem[]
}

export function buildNavSections(
  projectId: string,
  availableServices: { type: string; name: string }[],
  enabledServices?: string[],
  serviceExtensions?: ServiceExtension[],
  deniedServices?: string[],
  canListBlockStorage = false,
  canListSharedFileSystem = false
): NavSection[] {
  const serviceIndex = getServiceIndex(availableServices)
  // Deny always wins and applies even without an allow/enabled list, so a service can be hidden
  // by deniedServices alone (deny-only). The two signals come from the resolved appConfig service
  // visibility (allowlist -> enabledServices, denylist -> deniedServices); see resolveServiceVisibility.
  const isEnabled = (service: string) =>
    (!enabledServices || enabledServices.includes(service)) && !deniedServices?.includes(service)

  const computeServices: NavItem[] = [
    ...(serviceIndex["image"]?.["glance"] && isEnabled("images")
      ? [
          {
            service: "images",
            label: t`Images`,
            navigate: (nav: NavigateFn) => nav({ to: "/projects/$projectId/compute/images", params: { projectId } }),
            params: { projectId },
          },
        ]
      : []),
    ...(serviceIndex?.["compute"]?.["nova"] && isEnabled("flavors")
      ? [
          {
            service: "flavors",
            label: t`Flavors`,
            navigate: (nav: NavigateFn) => nav({ to: "/projects/$projectId/compute/flavors", params: { projectId } }),
            params: { projectId },
          },
        ]
      : []),
    ...(serviceIndex?.["compute"]?.["nova"] && isEnabled("instances")
      ? [
          {
            service: "instances",
            label: t`Instances`,
            navigate: (nav: NavigateFn) => nav({ to: "/projects/$projectId/compute/instances", params: { projectId } }),
            params: { projectId },
          },
        ]
      : []),
    ...(serviceIndex?.["compute"]?.["nova"] && isEnabled("keypairs")
      ? [
          {
            service: "keypairs",
            label: t`SSH Key Pairs`,
            navigate: (nav: NavigateFn) =>
              nav({ to: "/projects/$projectId/compute/ssh-key-pairs", params: { projectId } }),
            params: { projectId },
          },
        ]
      : []),
  ]

  const networkServices: NavItem[] = serviceIndex["network"]
    ? [
        ...(isEnabled("networks")
          ? [
              {
                service: "networks",
                label: t`Networks`,
                navigate: (nav: NavigateFn) =>
                  nav({ to: "/projects/$projectId/network/networks", params: { projectId } }),
                params: { projectId },
              },
            ]
          : []),
        ...(isEnabled("routers")
          ? [
              {
                service: "routers",
                label: t`Routers`,
                navigate: (nav: NavigateFn) =>
                  nav({ to: "/projects/$projectId/network/routers", params: { projectId } }),
                params: { projectId },
              },
            ]
          : []),
        ...(isEnabled("ports")
          ? [
              {
                service: "ports",
                label: t`Fixed IPs / Ports`,
                navigate: (nav: NavigateFn) => nav({ to: "/projects/$projectId/network/ports", params: { projectId } }),
                params: { projectId },
              },
            ]
          : []),
        ...(isEnabled("floatingips")
          ? [
              {
                service: "floatingips",
                label: t`Floating IPs`,
                navigate: (nav: NavigateFn) =>
                  nav({ to: "/projects/$projectId/network/floatingips", params: { projectId } }),
                params: { projectId },
              },
            ]
          : []),
        ...(isEnabled("securitygroups")
          ? [
              {
                service: "securitygroups",
                label: t`Security Groups`,
                navigate: (nav: NavigateFn) =>
                  nav({ to: "/projects/$projectId/network/securitygroups", params: { projectId } }),
                params: { projectId },
              },
            ]
          : []),
      ]
    : []

  const storageServices: NavItem[] = [
    ...(hasServiceByName(serviceIndex, STORAGE_PROVIDER.SWIFT) && isEnabled("containers")
      ? [
          {
            service: "containers",
            label: t`Object Storage (Swift)`,
            navigate: (nav: NavigateFn) =>
              nav({
                to: "/projects/$projectId/storage/$provider/$storageType",
                params: {
                  projectId,
                  provider: STORAGE_PROVIDER.SWIFT,
                  storageType: STORAGE_TYPE_BY_PROVIDER[STORAGE_PROVIDER.SWIFT],
                },
              }),
            params: {
              projectId,
              provider: STORAGE_PROVIDER.SWIFT,
              storageType: STORAGE_TYPE_BY_PROVIDER[STORAGE_PROVIDER.SWIFT],
            },
          },
        ]
      : []),
    ...(hasServiceByName(serviceIndex, STORAGE_PROVIDER.CEPH) && isEnabled("ceph-containers")
      ? [
          {
            service: "ceph-containers",
            label: t`Object Storage (Ceph)`,
            navigate: (nav: NavigateFn) =>
              nav({
                to: "/projects/$projectId/storage/$provider/$storageType",
                params: {
                  projectId,
                  provider: STORAGE_PROVIDER.CEPH,
                  storageType: STORAGE_TYPE_BY_PROVIDER[STORAGE_PROVIDER.CEPH],
                },
              }),
            params: {
              projectId,
              provider: STORAGE_PROVIDER.CEPH,
              storageType: STORAGE_TYPE_BY_PROVIDER[STORAGE_PROVIDER.CEPH],
            },
          },
        ]
      : []),
    ...(findCinderService(availableServices) && isEnabled("volumes") && canListBlockStorage
      ? [
          {
            service: "volumes",
            label: t`Volumes`,
            navigate: (nav: NavigateFn) => nav({ to: "/projects/$projectId/volumes", params: { projectId } }),
            params: { projectId },
            children: [
              childItem(
                projectId,
                "volumes-snapshots",
                t`Snapshots`,
                (nav) => nav({ to: "/projects/$projectId/volumes/snapshots", params: { projectId } }),
                "/_auth/projects/$projectId/volumes/snapshots"
              ),
            ],
          },
        ]
      : []),
    ...(hasManilaService(availableServices) && isEnabled("shared-file-system") && canListSharedFileSystem
      ? [
          {
            service: "shared-file-system",
            label: t`Shared File System`,
            navigate: (nav: NavigateFn) =>
              nav({ to: "/projects/$projectId/shared-file-system", params: { projectId } }),
            params: { projectId },
            children: [
              childItem(
                projectId,
                "shared-file-system-shares",
                t`Shares`,
                (nav) => nav({ to: "/projects/$projectId/shared-file-system/shares", params: { projectId } }),
                "/_auth/projects/$projectId/shared-file-system/shares"
              ),
              childItem(
                projectId,
                "shared-file-system-share-networks",
                t`Share Networks`,
                (nav) => nav({ to: "/projects/$projectId/shared-file-system/share-networks", params: { projectId } }),
                "/_auth/projects/$projectId/shared-file-system/share-networks"
              ),
              childItem(
                projectId,
                "shared-file-system-security-services",
                t`Security Services`,
                (nav) =>
                  nav({ to: "/projects/$projectId/shared-file-system/security-services", params: { projectId } }),
                "/_auth/projects/$projectId/shared-file-system/security-services"
              ),
            ],
          },
        ]
      : []),
  ]

  const kubernetesServices: NavItem[] =
    hasAnyLandscapeService(availableServices) && isEnabled("kubernetes")
      ? [
          {
            service: "kubernetes",
            label: t`Kubernetes`,
            navigate: (nav: NavigateFn) => nav({ to: "/projects/$projectId/kubernetes", params: { projectId } }),
            params: { projectId },
          },
        ]
      : []

  // Seed the section map with built-in sections
  const sectionMap = new Map<string, NavSection>([
    ["compute", { section: "compute", label: t`Compute`, services: computeServices }],
    ["network", { section: "network", label: t`Network`, services: networkServices }],
    ["storage", { section: "storage", label: t`Storage`, services: storageServices }],
    ["kubernetes", { section: "kubernetes", label: t`Containers`, services: kubernetesServices }],
    [
      "authorization",
      {
        section: "authorization",
        label: t`Authorization`,
        services: [
          ...(serviceIndex["key-manager"]?.["barbican"] && isEnabled("key-manager")
            ? [
                {
                  service: "key-manager",
                  label: t`Key Manager`,
                  navigate: (nav: NavigateFn) =>
                    nav({
                      to: "/projects/$projectId/authorization/key-manager/secrets",
                      params: { projectId },
                    }),
                  params: { projectId },
                  children: [
                    childItem(
                      projectId,
                      "key-manager-secrets",
                      t`Secrets`,
                      (nav) =>
                        nav({ to: "/projects/$projectId/authorization/key-manager/secrets", params: { projectId } }),
                      "/_auth/projects/$projectId/authorization/key-manager/secrets"
                    ),
                    childItem(
                      projectId,
                      "key-manager-containers",
                      t`Containers`,
                      (nav) =>
                        nav({ to: "/projects/$projectId/authorization/key-manager/containers", params: { projectId } }),
                      "/_auth/projects/$projectId/authorization/key-manager/containers"
                    ),
                    childItem(
                      projectId,
                      "key-manager-orders",
                      t`Orders`,
                      (nav) =>
                        nav({ to: "/projects/$projectId/authorization/key-manager/orders", params: { projectId } }),
                      "/_auth/projects/$projectId/authorization/key-manager/orders"
                    ),
                  ],
                },
              ]
            : []),
        ],
      },
    ],
    ["services", { section: "services", label: t`Services`, services: [] }],
  ])

  // Merge service extensions: activate when the service exists in the project's catalog
  for (const extension of serviceExtensions ?? []) {
    if (!serviceIndex[extension.serviceType]?.[extension.serviceName]) continue
    if (enabledServices && !enabledServices.includes(extension.serviceType)) continue
    if (deniedServices?.includes(extension.serviceType)) continue

    sectionMap.get("services")?.services.push({
      service: extension.serviceType,
      label: extension.label,
      navigate: (nav: NavigateFn) =>
        nav({
          to: "/projects/$projectId/services/$serviceType",
          params: { projectId, serviceType: extension.serviceType },
        }),
      params: { projectId, serviceType: extension.serviceType },
    })
  }

  return [...sectionMap.values()].filter((s) => s.services.length > 0)
}
