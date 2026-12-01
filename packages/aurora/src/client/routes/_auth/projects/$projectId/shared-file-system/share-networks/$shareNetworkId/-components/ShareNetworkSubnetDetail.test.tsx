import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { trpcReact } from "@/client/trpcClient"
import { ShareNetworkSubnetDetail } from "./ShareNetworkSubnetDetail"

const mockSetBreadcrumb = vi.fn()

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      getShareNetworkById: { useQuery: vi.fn() },
    },
  },
}))

vi.mock("@/client/hooks/useSetBreadcrumb", () => ({
  useSetBreadcrumb: (...args: unknown[]) => mockSetBreadcrumb(...args),
}))

vi.mock("@/client/components/ContentHeader/ContentHeader", () => ({
  ContentHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

vi.mock("./ShareNetworkSubnetDetailsView", () => ({
  ShareNetworkSubnetDetailsView: ({ subnet }: { subnet: { cidr?: string } }) => (
    <div data-testid="subnet-details-view">{subnet.cidr}</div>
  ),
}))

vi.mock("./ShareNetworkDetail", () => ({
  ShareNetworkLoadError: () => <div data-testid="share-network-load-error" />,
}))

vi.mock(
  "@/client/routes/_auth/projects/$projectId/shared-file-system/-components/SharedFileSystemDetailLoadError",
  () => ({
    SharedFileSystemDetailLoadError: ({ notFoundTitle }: { notFoundTitle: string }) => <div>{notFoundTitle}</div>,
  })
)

const mockQuery = (value: object) =>
  vi.mocked(trpcReact.sharedFileSystem.getShareNetworkById.useQuery).mockReturnValue({
    refetch: vi.fn(),
    ...value,
  } as never)

const renderComponent = () =>
  render(
    <I18nProvider i18n={i18n}>
      <ShareNetworkSubnetDetail projectId="proj-1" shareNetworkId="sn-1" subnetId="sub-2" routeId="route-id" />
    </I18nProvider>
  )

describe("ShareNetworkSubnetDetail", () => {
  beforeEach(() => {
    i18n.activate("en")
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("reads the subnet from the share network query and sets the crumb to its ID", () => {
    mockQuery({
      status: "success",
      data: { id: "sn-1", share_network_subnets: [{ id: "sub-1" }, { id: "sub-2", cidr: "10.0.0.0/24" }] },
    })
    renderComponent()

    expect(trpcReact.sharedFileSystem.getShareNetworkById.useQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareNetworkId: "sn-1" },
      { retry: false }
    )
    expect(mockSetBreadcrumb).toHaveBeenCalledWith("route-id", "sub-2")
    expect(screen.getByRole("heading", { name: "sub-2" })).toBeInTheDocument()
    expect(screen.getByTestId("subnet-details-view")).toHaveTextContent("10.0.0.0/24")
  })

  it("shows a loading state while the share network loads", () => {
    mockQuery({ status: "pending" })
    renderComponent()

    expect(screen.getByText("Loading Subnet Details...")).toBeInTheDocument()
  })

  it("shows the share network load error when the share network fails", () => {
    mockQuery({ status: "error", error: { data: { code: "NOT_FOUND" } } })
    renderComponent()

    expect(screen.getByTestId("share-network-load-error")).toBeInTheDocument()
  })

  it("shows Subnet Not Found when the share network has no such subnet", () => {
    mockQuery({ status: "success", data: { id: "sn-1", share_network_subnets: [{ id: "sub-1" }] } })
    renderComponent()

    expect(screen.getByText("Subnet Not Found")).toBeInTheDocument()
    expect(screen.queryByTestId("subnet-details-view")).not.toBeInTheDocument()
  })
})
