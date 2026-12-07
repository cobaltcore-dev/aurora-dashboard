import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { SecurityServiceInShareNetwork } from "./SecurityServiceInShareNetwork"

const h = vi.hoisted(() => ({
  permissions: { isPending: false, canListSecurityServices: true },
  list: undefined as { id: string }[] | undefined,
  useQuery: vi.fn(),
}))

vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: () => h.permissions,
}))
vi.mock("@/client/trpcClient", () => ({
  trpcReact: { sharedFileSystem: { listSecurityServices: { useQuery: h.useQuery } } },
}))
vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/security-services/-components/SecurityServiceDetail",
  () => ({
    SecurityServiceDetail: ({ securityServiceId, routeId }: { securityServiceId: string; routeId: string }) => (
      <div data-testid="detail">{`${securityServiceId}@${routeId}`}</div>
    ),
  })
)

const renderPage = (onUnrelated = vi.fn()) => {
  render(
    <SecurityServiceInShareNetwork
      projectId="proj-1"
      shareNetworkId="net-1"
      securityServiceId="sec-1"
      routeId="/route"
      onUnrelated={onUnrelated}
    />
  )
  return onUnrelated
}

describe("SecurityServiceInShareNetwork", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.permissions = { isPending: false, canListSecurityServices: true }
    h.list = undefined
    h.useQuery.mockImplementation(() => ({ data: h.list }))
  })

  it("renders the security service detail with the nested route's ID", () => {
    renderPage()
    expect(screen.getByTestId("detail")).toHaveTextContent("sec-1@/route")
    expect(h.useQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareNetworkId: "net-1" },
      { enabled: true, retry: false }
    )
  })

  it("stays while the list is loading", () => {
    expect(renderPage()).not.toHaveBeenCalled()
  })

  it("stays when the share network has the security service", () => {
    h.list = [{ id: "other" }, { id: "sec-1" }]
    expect(renderPage()).not.toHaveBeenCalled()
  })

  it("leaves for the canonical address when the share network doesn't have it", () => {
    h.list = [{ id: "other" }]
    expect(renderPage()).toHaveBeenCalledOnce()
  })

  it("leaves for the canonical address when the relation can't be checked (no list permission)", () => {
    h.permissions = { isPending: false, canListSecurityServices: false }
    expect(renderPage()).toHaveBeenCalledOnce()
  })

  it("waits for permissions before deciding", () => {
    h.permissions = { isPending: true, canListSecurityServices: false }
    expect(renderPage()).not.toHaveBeenCalled()
  })
})
