import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, cleanup } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { I18nProvider } from "@lingui/react"
import { i18n } from "@lingui/core"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ShareNetwork } from "@/server/SharedFileSystem/types/shareNetwork"
import type { SecurityService } from "@/server/SharedFileSystem/types/securityService"
import { trpcReact } from "@/client/trpcClient"
import { ShareNetworkDetailsView } from "./ShareNetworkDetailsView"

// Mocks
const perms = vi.hoisted(() => ({ canListShareServers: true }))
vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: () => ({
    canListSecurityServices: true,
    canListShareServers: perms.canListShareServers,
  }),
}))

vi.mock("./ShareNetworkSubnetsTable", () => ({
  ShareNetworkSubnetsTable: vi.fn(({ subnets, onOpenSubnet }) => (
    <div data-testid="subnets-table-mock">
      Subnets: {subnets.length}
      <button onClick={() => onOpenSubnet("sub-1")}>Open subnet</button>
    </div>
  )),
}))

vi.mock("./ShareNetworkDetailPanel", () => ({
  ShareNetworkDetailPanel: vi.fn(({ openedPanel, onClose }) => (
    <div
      data-testid="share-network-detail-panel"
      data-opened={openedPanel ? `${openedPanel.kind}:${openedPanel.id}` : ""}
    >
      <button onClick={onClose}>Close panel</button>
    </div>
  )),
}))

vi.mock("./ShareNetworkSecurityServicesTable", () => ({
  ShareNetworkSecurityServicesTable: vi.fn(
    ({ securityServices, isLoading, error, canListSecurityServices, onOpenSecurityService }) => (
      <div data-testid="security-services-table-mock">
        <button onClick={() => onOpenSecurityService("sec-1")}>Open security service</button>
        {canListSecurityServices ? `Security Services: ${securityServices.length}` : "No permission"}
        {isLoading && " (loading)"}
        {error && " (error)"}
      </div>
    )
  ),
}))

vi.mock("./ShareNetworkShareServersTable", () => ({
  ShareNetworkShareServersTable: vi.fn(({ shareServers, isLoading, error, canListShareServers, onOpenShareServer }) => (
    <div data-testid="share-servers-table-mock">
      <button onClick={() => onOpenShareServer("srv-1")}>Open share server</button>
      {canListShareServers ? `Share Servers: ${shareServers.length}` : "No permission"}
      {isLoading && " (loading)"}
      {error && " (error)"}
    </div>
  )),
}))

const mockShareNetwork: ShareNetwork = {
  id: "net-123",
  name: "My Network",
  status: "active",
  description: "Test description",
  created_at: "2024-01-15T10:30:00Z",
  updated_at: "2024-01-16T12:00:00Z",
  share_network_subnets: [{ id: "sub-1" }, { id: "sub-2" }],
}

const mockSecurityServices: SecurityService[] = [
  {
    id: "sec-1",
    name: "Service 1",
    type: "ldap",
    status: "new",
    project_id: null,
    user: null,
    dns_ip: null,
    ou: null,
    domain: null,
    server: null,
    description: null,
    created_at: null,
    updated_at: null,
  },
]

vi.mock("@/client/trpcClient", () => ({
  trpcReact: {
    sharedFileSystem: {
      listSecurityServices: {
        useQuery: vi.fn(),
      },
      listShareServers: {
        useQuery: vi.fn(),
      },
    },
  },
}))

describe("ShareNetworkDetailsView", () => {
  let queryClient: QueryClient

  beforeEach(() => {
    perms.canListShareServers = true
    vi.mocked(trpcReact.sharedFileSystem.listShareServers.useQuery).mockReturnValue({
      data: [{ id: "srv-1" }],
      isLoading: false,
      error: null,
    } as never)
    i18n.activate("en")
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  const renderComponent = (
    activeTab: "subnets" | "security-services" | "share-servers" = "subnets",
    panel: {
      openedPanel?: { kind: "subnet" | "share-server" | "security-service"; id: string }
      onOpenPanel?: (kind: "subnet" | "share-server" | "security-service", id: string) => void
      onClosePanel?: () => void
    } = {}
  ) => {
    const onTabChange = vi.fn()
    return {
      ...render(
        <QueryClientProvider client={queryClient}>
          <I18nProvider i18n={i18n}>
            <PortalProvider>
              <ShareNetworkDetailsView
                shareNetwork={mockShareNetwork}
                projectId="proj-1"
                activeTab={activeTab}
                onTabChange={onTabChange}
                openedPanel={panel.openedPanel}
                onOpenPanel={panel.onOpenPanel ?? vi.fn()}
                onClosePanel={panel.onClosePanel ?? vi.fn()}
              />
            </PortalProvider>
          </I18nProvider>
        </QueryClientProvider>
      ),
      onTabChange,
    }
  }

  it("renders all field labels and values", () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    renderComponent()

    expect(screen.getByText("Name")).toBeInTheDocument()
    expect(screen.getByText("My Network")).toBeInTheDocument()
    expect(screen.getByText("ID")).toBeInTheDocument()
    expect(screen.getByText("net-123")).toBeInTheDocument()
    expect(screen.getByText("Status")).toBeInTheDocument()
    expect(screen.getByText("Description")).toBeInTheDocument()
    expect(screen.getByText("Test description")).toBeInTheDocument()
    expect(screen.getByText("Created")).toBeInTheDocument()
    expect(screen.getByText(/1\/15\/2024/)).toBeInTheDocument()
    expect(screen.getByText("Updated")).toBeInTheDocument()
    expect(screen.getByText(/1\/16\/2024/)).toBeInTheDocument()
  })

  it("renders Subnets tab as active by default", () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    renderComponent("subnets")

    expect(screen.getByText("Subnets")).toBeInTheDocument()
    expect(screen.getByTestId("subnets-table-mock")).toHaveTextContent("Subnets: 2")
  })

  it("passes empty array to subnets table when share_network_subnets is missing", () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    const networkWithoutSubnets = { ...mockShareNetwork, share_network_subnets: undefined }
    render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider i18n={i18n}>
          <PortalProvider>
            <ShareNetworkDetailsView
              shareNetwork={networkWithoutSubnets}
              projectId="proj-1"
              activeTab="subnets"
              onTabChange={vi.fn()}
              onOpenPanel={vi.fn()}
              onClosePanel={vi.fn()}
            />
          </PortalProvider>
        </I18nProvider>
      </QueryClientProvider>
    )

    expect(screen.getByTestId("subnets-table-mock")).toHaveTextContent("Subnets: 0")
  })

  it("calls listSecurityServices.useQuery with project_id and shareNetworkId while Subnets tab is active", () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    renderComponent("subnets")

    expect(trpcReact.sharedFileSystem.listSecurityServices.useQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareNetworkId: "net-123" },
      { enabled: true, retry: false }
    )
  })

  it("calls onTabChange when Security Services tab is clicked", async () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    const { onTabChange } = renderComponent("subnets")
    const user = userEvent.setup()

    const securityServicesTab = screen.getByText("Security Services")
    await user.click(securityServicesTab)

    expect(onTabChange).toHaveBeenCalledWith("security-services")
  })

  it("renders the Share Servers tab and calls onTabChange when it is clicked", async () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    const { onTabChange } = renderComponent("subnets")
    const user = userEvent.setup()

    await user.click(screen.getByText("Share Servers"))

    expect(onTabChange).toHaveBeenCalledWith("share-servers")
  })

  it("renders the share servers table when the Share Servers tab is active", () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    renderComponent("share-servers")

    expect(screen.getByTestId("share-servers-table-mock")).toHaveTextContent("Share Servers: 1")
  })

  it("calls listShareServers.useQuery with project_id and shareNetworkId, enabled by the permission", () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    renderComponent("subnets")

    expect(trpcReact.sharedFileSystem.listShareServers.useQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareNetworkId: "net-123" },
      { enabled: true, retry: false }
    )
  })

  it("disables the listShareServers query when canListShareServers is false", () => {
    perms.canListShareServers = false
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    renderComponent("share-servers")

    expect(trpcReact.sharedFileSystem.listShareServers.useQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareNetworkId: "net-123" },
      { enabled: false, retry: false }
    )
    expect(screen.getByTestId("share-servers-table-mock")).toHaveTextContent("No permission")
  })

  it("still renders description list when security-services query fails", () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: { message: "boom" } as never,
    } as never)

    renderComponent("security-services")

    expect(screen.getByText("My Network")).toBeInTheDocument()
    expect(screen.getByText("Test description")).toBeInTheDocument()
    expect(screen.getByTestId("security-services-table-mock")).toHaveTextContent("(error)")
  })

  it("wires the subnets table to open the subnet Panel", async () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)
    const onOpenPanel = vi.fn()

    renderComponent("subnets", { onOpenPanel })
    await userEvent.setup().click(screen.getByRole("button", { name: "Open subnet" }))

    expect(onOpenPanel).toHaveBeenCalledWith("subnet", "sub-1")
  })

  it("wires the security services table to open the security-service Panel", async () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)
    const onOpenPanel = vi.fn()

    renderComponent("security-services", { onOpenPanel })
    await userEvent.setup().click(screen.getByRole("button", { name: "Open security service" }))

    expect(onOpenPanel).toHaveBeenCalledWith("security-service", "sec-1")
  })

  it("wires the share servers table to open the share-server Panel", async () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)
    const onOpenPanel = vi.fn()

    renderComponent("share-servers", { onOpenPanel })
    await userEvent.setup().click(screen.getByRole("button", { name: "Open share server" }))

    expect(onOpenPanel).toHaveBeenCalledWith("share-server", "srv-1")
  })

  it("renders the Panel container with the opened panel and closes it through onClosePanel", async () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)
    const onClosePanel = vi.fn()

    renderComponent("subnets", { openedPanel: { kind: "subnet", id: "sub-1" }, onClosePanel })

    expect(screen.getByTestId("share-network-detail-panel")).toHaveAttribute("data-opened", "subnet:sub-1")
    await userEvent.setup().click(screen.getByRole("button", { name: "Close panel" }))
    expect(onClosePanel).toHaveBeenCalledOnce()
  })

  it("renders no extra tRPC query beyond security services and share servers", () => {
    vi.mocked(trpcReact.sharedFileSystem.listSecurityServices.useQuery).mockReturnValue({
      data: mockSecurityServices,
      isLoading: false,
      error: null,
    } as never)

    renderComponent("subnets")

    expect(trpcReact.sharedFileSystem.listSecurityServices.useQuery).toHaveBeenCalledWith(
      { project_id: "proj-1", shareNetworkId: "net-123" },
      { enabled: true, retry: false }
    )
    expect(trpcReact.sharedFileSystem.listSecurityServices.useQuery).toHaveBeenCalledTimes(1)
    expect(trpcReact.sharedFileSystem.listShareServers.useQuery).toHaveBeenCalledTimes(1)
  })
})
