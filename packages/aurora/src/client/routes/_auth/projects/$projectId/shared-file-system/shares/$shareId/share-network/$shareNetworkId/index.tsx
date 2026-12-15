import { createFileRoute, useNavigate, useRouter, type ErrorComponentProps } from "@tanstack/react-router"
import { t } from "@lingui/core/macro"
import type { RouteInfo } from "@/client/routes/routeInfo"
import { parsePanelSearch, usePanelState, type PanelSearchParams } from "@/client/hooks/usePanelState"
import {
  ShareNetworkDetail,
  ShareNetworkLoadError,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/ShareNetworkDetail"
import {
  DEFAULT_SHARE_NETWORK_DETAILS_TAB,
  isShareNetworkDetailsTab,
  SHARE_NETWORK_PANEL_KINDS,
  type ShareNetworkDetailsTab,
  type ShareNetworkPanelKind,
} from "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/shareNetworkDetailUtils"

export type ShareNetworkDetailsSearchParams = {
  tab?: ShareNetworkDetailsTab
} & PanelSearchParams<ShareNetworkPanelKind>

function ShareNetworkDetailErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter()

  const handleRetry = () => {
    reset()
    void router.invalidate()
  }

  return <ShareNetworkLoadError error={error} onRetry={handleRetry} />
}

export const Route = createFileRoute(
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/"
)({
  staticData: {
    section: "storage",
    service: "shared-file-system",
    analytics: { name: "shared-file-system.share_networks.detail" },
  } satisfies RouteInfo,
  validateSearch: (search: Record<string, unknown>): ShareNetworkDetailsSearchParams => ({
    tab: isShareNetworkDetailsTab(search.tab) ? search.tab : undefined,
    ...parsePanelSearch(search, SHARE_NETWORK_PANEL_KINDS),
  }),
  head: () => ({ meta: [{ title: t`Share Network` }] }),
  component: ShareNetworkDetailRoute,
  errorComponent: ShareNetworkDetailErrorComponent,
})

function ShareNetworkDetailRoute() {
  const { projectId, shareId, shareNetworkId } = Route.useParams()
  const { tab = DEFAULT_SHARE_NETWORK_DETAILS_TAB, panel, id } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const handleTabChange = (newTab: ShareNetworkDetailsTab) => {
    void navigate({
      search: (prev: ShareNetworkDetailsSearchParams) => ({
        ...prev,
        tab: newTab === DEFAULT_SHARE_NETWORK_DETAILS_TAB ? undefined : newTab,
      }),
      replace: true,
      // Only the query string changes: keep the scroll position (the router scrolls to top by default)
      resetScroll: false,
    })
  }

  // Opening and closing a Panel each push a history entry, so Back undoes the last step
  const { openedPanel, openPanel, closePanel } = usePanelState<ShareNetworkPanelKind>({
    panel,
    id,
    onChange: (next) =>
      void navigate({
        search: (prev: ShareNetworkDetailsSearchParams) => ({ ...prev, panel: next.panel, id: next.id }),
        resetScroll: false,
      }),
  })

  return (
    <ShareNetworkDetail
      key={shareNetworkId}
      projectId={projectId}
      shareNetworkId={shareNetworkId}
      viaShareId={shareId}
      activeTab={tab}
      onTabChange={handleTabChange}
      openedPanel={openedPanel}
      onOpenPanel={openPanel}
      onClosePanel={closePanel}
    />
  )
}
