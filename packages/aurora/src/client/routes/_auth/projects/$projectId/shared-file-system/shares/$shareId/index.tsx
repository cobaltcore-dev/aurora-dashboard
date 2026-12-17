import { t } from "@lingui/core/macro"
import { createFileRoute, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { parsePanelSearch, usePanelState, type PanelSearchParams } from "@/client/hooks/usePanelState"
import { ShareDetail, ShareLoadError } from "./-components/ShareDetail"
import {
  DEFAULT_SHARE_DETAILS_TAB,
  isShareDetailsTab,
  SHARE_PANEL_KINDS,
  type ShareDetailsTab,
  type SharePanelKind,
} from "./-components/shareDetailUtils"

export type ShareDetailsSearchParams = { tab?: ShareDetailsTab } & PanelSearchParams<SharePanelKind>

function ShareDetailErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  const handleRetry = () => {
    reset()
    void router.invalidate()
  }

  return <ShareLoadError error={error} onRetry={handleRetry} />
}

export const Route = createFileRoute("/_auth/projects/$projectId/shared-file-system/shares/$shareId/")({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.shares.detail" },
  } satisfies RouteInfo,
  validateSearch: (search: Record<string, unknown>): ShareDetailsSearchParams => ({
    tab: isShareDetailsTab(search.tab) ? search.tab : undefined,
    ...parsePanelSearch(search, SHARE_PANEL_KINDS),
  }),
  head: () => ({ meta: [{ title: t`Share Details` }] }),
  component: ShareDetailRoute,
  errorComponent: ShareDetailErrorComponent,
})

function ShareDetailRoute() {
  const { projectId, shareId } = Route.useParams()
  const { tab = DEFAULT_SHARE_DETAILS_TAB, panel, id } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const handleTabChange = (newTab: ShareDetailsTab) => {
    void navigate({
      search: (prev) => ({
        ...prev,
        tab: newTab === DEFAULT_SHARE_DETAILS_TAB ? undefined : newTab,
      }),
      replace: true,
      // Only the query string changes: keep the scroll position (the router scrolls to top by default)
      resetScroll: false,
    })
  }

  // Opening and closing a Panel each push a history entry, so Back undoes the last step
  const { openedPanel, openPanel, closePanel } = usePanelState<SharePanelKind>({
    panel,
    id,
    onChange: (next) =>
      void navigate({
        search: (prev) => ({ ...prev, panel: next.panel, id: next.id }),
        resetScroll: false,
      }),
  })

  return (
    <ShareDetail
      key={shareId}
      projectId={projectId}
      shareId={shareId}
      activeTab={tab}
      onTabChange={handleTabChange}
      openedPanel={openedPanel}
      onOpenPanel={openPanel}
      onClosePanel={closePanel}
    />
  )
}
