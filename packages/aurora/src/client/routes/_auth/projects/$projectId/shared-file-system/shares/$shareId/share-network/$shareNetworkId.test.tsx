import { render } from "@testing-library/react"
import type { ComponentType } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { Route } from "./$shareNetworkId"

const SS_ROUTE =
  "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services/$securityServiceId"

const h = vi.hoisted(() => ({
  matches: [] as { routeId: string; params?: Record<string, string> }[],
  share: undefined as { id: string; share_network_id?: string | null } | undefined,
  navigate: vi.fn(),
  layoutProps: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (id: string) => (options: unknown) => ({
    id,
    options,
    useParams: () => ({ projectId: "proj-1", shareId: "share-1", shareNetworkId: "net-1" }),
  }),
  useMatches: () => h.matches,
  useNavigate: () => h.navigate,
}))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { getShareById: { useQuery: () => ({ data: h.share }) } } },
}))
vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/-components/ShareNetworkLayout",
  () => ({
    ShareNetworkLayout: (props: unknown) => {
      h.layoutProps(props)
      return null
    },
  })
)

const Layout = (Route as unknown as { options: { component: ComponentType } }).options.component

describe("share network under a share ($shareId/share-network/$shareNetworkId)", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.matches = []
    h.share = undefined
  })

  it("renders the share network layout with the nested security service route and tab path", () => {
    render(<Layout />)
    expect(h.layoutProps).toHaveBeenCalledWith(
      expect.objectContaining({
        shareNetworkId: "net-1",
        routeId: "/_auth/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId",
        securityServiceRouteId: SS_ROUTE,
        securityServicesTabPath:
          "/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/security-services",
      })
    )
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("stays when the share uses this share network", () => {
    h.share = { id: "share-1", share_network_id: "net-1" }
    render(<Layout />)
    expect(h.navigate).not.toHaveBeenCalled()
  })

  it("leaves for the canonical share network when the share uses another one, keeping the search (tab, panel, id)", () => {
    h.share = { id: "share-1", share_network_id: "net-2" }
    render(<Layout />)
    expect(h.navigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId",
      params: { projectId: "proj-1", shareNetworkId: "net-1" },
      search: true,
      replace: true,
    })
  })

  it("keeps an open security service when leaving for the canonical address", () => {
    h.share = { id: "share-1", share_network_id: "net-2" }
    h.matches = [{ routeId: SS_ROUTE, params: { securityServiceId: "sec-1" } }]
    render(<Layout />)
    expect(h.navigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/security-services/$securityServiceId",
      params: { projectId: "proj-1", shareNetworkId: "net-1", securityServiceId: "sec-1" },
      replace: true,
    })
  })
})
