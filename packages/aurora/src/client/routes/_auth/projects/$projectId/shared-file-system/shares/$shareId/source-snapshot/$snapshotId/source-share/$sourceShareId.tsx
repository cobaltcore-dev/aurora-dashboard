import { createFileRoute, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { ShareLoadError } from "@/client/routes/_auth/projects/$projectId/shared-file-system/shares/$shareId/-components/ShareDetail"
import {
  DEFAULT_SHARE_DETAILS_TAB,
  isShareDetailsTab,
  type ShareDetailsTab,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/shares/$shareId/-components/shareDetailUtils"
import { SourceShareDetail } from "@/client/routes/_auth/projects/$projectId/shared-file-system/snapshots/-components/SourceShareDetail"

function SourceShareErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  const handleRetry = () => {
    reset()
    void router.invalidate()
  }

  return <ShareLoadError error={error} onRetry={handleRetry} />
}

// The share the snapshot was taken of, opened from its Source Share link: Shares › my-share › my-snapshot › its-source-share
export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/source-snapshot/$snapshotId/source-share/$sourceShareId"
)({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.shares.detail" },
  } satisfies RouteInfo,
  validateSearch: (search: Record<string, unknown>): { tab?: ShareDetailsTab } => ({
    tab: isShareDetailsTab(search.tab) ? search.tab : undefined,
  }),
  head: () => ({ meta: [{ title: t`Share Details` }] }),
  component: SourceShareRoute,
  errorComponent: SourceShareErrorComponent,
})

function SourceShareRoute() {
  const { projectId, snapshotId, sourceShareId } = Route.useParams()
  const { tab = DEFAULT_SHARE_DETAILS_TAB } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const handleTabChange = (newTab: ShareDetailsTab) => {
    void navigate({
      search: (prev) => ({ ...prev, tab: newTab === DEFAULT_SHARE_DETAILS_TAB ? undefined : newTab }),
      replace: true,
      // Only the query string changes: keep the scroll position (the router scrolls to top by default)
      resetScroll: false,
    })
  }

  return (
    <SourceShareDetail
      projectId={projectId}
      snapshotId={snapshotId}
      sourceShareId={sourceShareId}
      routeId={Route.id}
      activeTab={tab}
      onTabChange={handleTabChange}
    />
  )
}
