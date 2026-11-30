import {
  createFileRoute,
  Outlet,
  redirect,
  isRedirect,
  useMatches,
  useNavigate,
  useRouter,
} from "@tanstack/react-router"
import { Button, Stack, Status, TabBar, TabBarItem } from "@cloudoperators/juno-ui-components"
import { msg } from "@lingui/core/macro"
import { useLingui } from "@lingui/react/macro"
import { hasManilaService } from "@/types/sharedFileSystem"
import { useSharedFileSystemPermissions } from "@/client/hooks/useSharedFileSystemPermissions"
import { ContentHeader } from "@/client/components/ContentHeader/ContentHeader"
import { RouteError } from "@/client/components/Errors/RouteError"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { SharedFileSystemUnauthorizedRedirect } from "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemUnauthorizedRedirect"

export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system")({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    crumb: { text: msg`Shared File System` },
  } satisfies RouteInfo,
  beforeLoad: async ({ context, params }) => {
    const { trpcClient, enabledServices, deniedServices } = context
    const { projectId } = params
    const isEnabled =
      (!enabledServices || enabledServices.includes("shared-file-system")) &&
      !deniedServices?.includes("shared-file-system")
    if (!isEnabled) {
      throw redirect({ to: "/projects/$projectId", params: { projectId } })
    }
    try {
      const services = await trpcClient?.auth.getAvailableServices.query()
      if (!hasManilaService(services ?? [])) {
        throw redirect({ to: "/projects/$projectId", params: { projectId } })
      }
    } catch (err) {
      if (isRedirect(err)) throw err
      throw redirect({ to: "/projects/$projectId", params: { projectId } })
    }
  },
  component: SharedFileSystemLayout,
  errorComponent: SharedFileSystemScopeError,
})

function SharedFileSystemScopeError({ error }: { error: unknown }) {
  const router = useRouter()
  const { t } = useLingui()
  const code = (error as { data?: { code?: string } } | undefined)?.data?.code
  if (code === "UNAUTHORIZED") return <SharedFileSystemUnauthorizedRedirect />
  if (code === "FORBIDDEN")
    return (
      <Status
        status="error"
        title={t`Access Denied`}
        body={t`You don't have permission to view shared file systems in this project.`}
      />
    )
  return (
    <Stack direction="vertical">
      <RouteError error={error} title={t`Failed to Load Shared File System`} />
      <Button size="xs" label={t`Try again`} onClick={() => void router.invalidate()} />
    </Stack>
  )
}

type MatchRouteId = { routeId: string }

/** What the current page shows, decided by the deepest matched route (nested SFS routes, #routing). */
type SharedFileSystemPage =
  "shares" | "share-networks" | "security-services" | "share" | "snapshot" | "share-network" | "security-service"

function resolveSharedFileSystemPage(matches: MatchRouteId[]): SharedFileSystemPage {
  const leaf = matches[matches.length - 1]?.routeId ?? ""
  // Most specific first: a security service under a share network under a share includes every parent's ID
  if (leaf.includes("$securityServiceId")) return "security-service"
  if (leaf.includes("$shareNetworkId")) return "share-network"
  if (leaf.includes("$snapshotId")) return "snapshot"
  if (leaf.includes("$shareId")) return "share"
  if (leaf.includes("/shared-file-system/share-networks")) return "share-networks"
  if (leaf.includes("/shared-file-system/security-services")) return "security-services"
  return "shares"
}

const DETAIL_PAGES: ReadonlySet<SharedFileSystemPage> = new Set([
  "share",
  "snapshot",
  "share-network",
  "security-service",
])

function resolveSharedFileSystemAccess(
  page: SharedFileSystemPage,
  permissions: ReturnType<typeof useSharedFileSystemPermissions>
): boolean {
  switch (page) {
    case "security-service":
      return permissions.canReadSecurityServices
    case "share-network":
      return permissions.canReadShareNetworks
    case "snapshot":
      return permissions.canReadSnapshots
    case "share":
      return permissions.canReadShares
    case "share-networks":
      return permissions.canListShareNetworks
    case "security-services":
      return permissions.canListSecurityServices
    case "shares":
      return permissions.canListShares
  }
}

const TAB_PATHS = {
  shares: "/projects/$projectId/shared-file-system/shares",
  "share-networks": "/projects/$projectId/shared-file-system/share-networks",
  "security-services": "/projects/$projectId/shared-file-system/security-services",
} as const

function SharedFileSystemLayout() {
  const { projectId } = Route.useParams()
  const { t } = useLingui()
  const navigate = useNavigate()
  const matches = useMatches()
  const page = resolveSharedFileSystemPage(matches)
  const isDetail = DETAIL_PAGES.has(page)
  const tab =
    page === "share-networks" ? "share-networks" : page === "security-services" ? "security-services" : "shares"
  const permissions = useSharedFileSystemPermissions(projectId)
  const canAccess = resolveSharedFileSystemAccess(page, permissions)

  if (permissions.isPending) return <Status status="progress" title={t`Loading Shared File System...`} />
  if (permissions.error?.data?.code === "UNAUTHORIZED") return <SharedFileSystemUnauthorizedRedirect />
  if (permissions.error?.data?.code === "FORBIDDEN")
    return (
      <Status
        status="error"
        title={t`Access Denied`}
        body={t`You don't have permission to view shared file systems in this project.`}
      />
    )
  if (permissions.error)
    return (
      <Stack direction="vertical">
        <RouteError error={permissions.error} title={t`Failed to Load Shared File System`} />
        <Button size="xs" label={t`Try again`} onClick={() => void permissions.refetch()} />
      </Stack>
    )
  if (!isDetail && !permissions.canListAny)
    return (
      <Status
        status="error"
        title={t`Access Denied`}
        body={t`You don't have permission to view shared file systems in this project.`}
      />
    )

  const accessDeniedBody = (() => {
    switch (page) {
      case "share-networks":
      case "share-network":
        return t`You don't have permission to view share networks in this project.`
      case "security-services":
      case "security-service":
        return t`You don't have permission to view security services in this project.`
      case "snapshot":
        return t`You don't have permission to view snapshots in this project.`
      default:
        return t`You don't have permission to view shares in this project.`
    }
  })()

  return (
    <div>
      {!isDetail && (
        <>
          <ContentHeader title={t`Shared File System`} projectId={projectId} />
          <TabBar
            appearance="tabs"
            ariaLabel={t`Shared file system resources`}
            activeItem={tab}
            onActiveItemChange={(value) => {
              void navigate({
                to: TAB_PATHS[String(value) as keyof typeof TAB_PATHS],
                params: { projectId },
              })
            }}
          >
            <TabBarItem label={t`Shares`} value="shares" />
            <TabBarItem label={t`Share Networks`} value="share-networks" />
            <TabBarItem label={t`Security Services`} value="security-services" />
          </TabBar>
        </>
      )}
      <div className="mt-4">
        {canAccess ? <Outlet /> : <Status status="error" title={t`Access Denied`} body={accessDeniedBody} />}
      </div>
    </div>
  )
}
