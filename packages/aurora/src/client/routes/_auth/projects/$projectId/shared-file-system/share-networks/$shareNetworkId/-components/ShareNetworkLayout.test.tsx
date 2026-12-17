import { render } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ShareNetworkLayout } from "./ShareNetworkLayout"

const h = vi.hoisted(() => ({
  data: undefined as { id: string; name?: string | null } | undefined,
  setBreadcrumb: vi.fn(),
  useQuery: vi.fn(),
}))

vi.mock("@tanstack/react-router", () => ({
  Outlet: () => <div data-testid="outlet" />,
}))
vi.mock("@/client/hooks/useSetBreadcrumb", () => ({ useSetBreadcrumb: h.setBreadcrumb }))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { getShareNetworkById: { useQuery: h.useQuery } } },
}))

const LAYOUT_ROUTE = "/_auth/projects/$projectId/shared-file-system/share-networks/$shareNetworkId"

const renderLayout = () =>
  render(<ShareNetworkLayout projectId="proj-1" shareNetworkId="net-1" routeId={LAYOUT_ROUTE} />)

describe("ShareNetworkLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.data = undefined
    h.useQuery.mockImplementation(() => ({ data: h.data }))
  })

  it("shows the ID in the crumb while loading and queries the share network", () => {
    renderLayout()
    expect(h.useQuery).toHaveBeenCalledWith({ project_id: "proj-1", shareNetworkId: "net-1" }, { retry: false })
    expect(h.setBreadcrumb).toHaveBeenCalledWith(LAYOUT_ROUTE, "net-1")
  })

  it("shows the name in the crumb once loaded", () => {
    h.data = { id: "net-1", name: "My Network" }
    renderLayout()
    expect(h.setBreadcrumb).toHaveBeenCalledWith(LAYOUT_ROUTE, "My Network")
  })
})
