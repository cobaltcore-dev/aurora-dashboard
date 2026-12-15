import { render } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ShareNetworkLayout } from "./ShareNetworkLayout"

const h = vi.hoisted(() => ({
  matches: [] as { routeId: string }[],
  data: undefined as { id: string; name?: string | null } | undefined,
  setBreadcrumb: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  Outlet: () => <div data-testid="outlet" />,
  useMatches: () => h.matches,
}))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: h.setBreadcrumb }))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { getShareNetworkById: { useQuery: h.useQuery } } },
}))

const LAYOUT_ROUTE = "/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId"
const SS_ROUTE = `${LAYOUT_ROUTE}/security-services/$securityServiceId` as const
const SERVER_ROUTE = `${LAYOUT_ROUTE}/share-servers/$shareServerId` as const
const SERVERS_TAB_PATH = "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/share-servers" as const
const TAB_PATH = "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services" as const

const renderLayout = () =>
  render(
    <ShareNetworkLayout
      projectId="proj-1"
      shareNetworkId="net-1"
      routeId={LAYOUT_ROUTE}
      securityServiceRouteId={SS_ROUTE}
      securityServicesTabPath={TAB_PATH}
      shareServerRouteId={SERVER_ROUTE}
      shareServersTabPath={SERVERS_TAB_PATH}
    />
  )

describe("ShareNetworkLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.matches = [{ routeId: LAYOUT_ROUTE }]
    h.data = undefined
    h.useQuery.mockImplementation(() => ({ data: h.data }))
  })

  it("shows the ID in the crumb while loading and queries the share network", () => {
    renderLayout()
    expect(h.useQuery).toHaveBeenCalledWith({ project_id: "proj-1", shareNetworkId: "net-1" }, { retry: false })
    expect(h.setBreadcrumb).toHaveBeenCalledWith(LAYOUT_ROUTE, "net-1", { to: undefined })
  })

  it("shows the name in the crumb once loaded", () => {
    h.data = { id: "net-1", name: "My Network" }
    renderLayout()
    expect(h.setBreadcrumb).toHaveBeenCalledWith(LAYOUT_ROUTE, "My Network", { to: undefined })
  })

  it("points the crumb at the Security Services tab when a security service is open below", () => {
    h.matches = [{ routeId: LAYOUT_ROUTE }, { routeId: SS_ROUTE }]
    renderLayout()
    expect(h.setBreadcrumb).toHaveBeenCalledWith(LAYOUT_ROUTE, "net-1", { to: TAB_PATH })
  })

  it("points the crumb at the Share Servers tab when a share server is open below", () => {
    h.matches = [{ routeId: LAYOUT_ROUTE }, { routeId: SERVER_ROUTE }]
    renderLayout()
    expect(h.setBreadcrumb).toHaveBeenCalledWith(LAYOUT_ROUTE, "net-1", { to: SERVERS_TAB_PATH })
  })
})
