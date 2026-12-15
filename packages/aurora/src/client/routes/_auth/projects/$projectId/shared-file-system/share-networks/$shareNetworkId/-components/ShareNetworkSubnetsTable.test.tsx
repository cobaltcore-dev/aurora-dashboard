import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { i18n } from "@lingui/core"
import { I18nProvider } from "@lingui/react"
import { PortalProvider } from "@cloudoperators/juno-ui-components"
import type { MouseEvent, ReactNode } from "react"
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest"
import type { ShareNetworkSubnetDetails } from "@/server/SharedFileSystem/types/shareNetwork"
import { ShareNetworkSubnetsTable } from "./ShareNetworkSubnetsTable"

const mockNavigate = vi.fn()
const mockNetworksAvailable = vi.fn<() => boolean>()

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  Link: ({
    to,
    params,
    children,
    className,
    onClick,
  }: {
    to: string
    params: Record<string, string>
    children: ReactNode
    className?: string
    onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
  }) => (
    <a
      href={Object.entries(params ?? {}).reduce((href, [key, value]) => href.replace("$" + key, value), to)}
      className={className}
      onClick={onClick}
    >
      {children}
    </a>
  ),
}))

vi.mock("./useNetworksAvailable", () => ({
  useNetworksAvailable: () => mockNetworksAvailable(),
}))

// SharedFileSystemIdLink's non-network targets are not rendered here
vi.mock("@/client/trpcClient", () => ({ trpcReact: { sharedFileSystem: {} } }))
vi.mock("@/client/hooks/useSharedFileSystemPermissions", () => ({
  useSharedFileSystemPermissions: () => ({}),
}))

vi.mock("@/client/hooks", () => ({
  useProjectId: () => "proj-1",
}))

const mockSubnetFull: ShareNetworkSubnetDetails = {
  id: "sub-123",
  availability_zone: "az1",
  cidr: "10.0.0.0/24",
  ip_version: 4,
  gateway: "10.0.0.1",
  network_type: "vxlan",
  mtu: 1500,
  segmentation_id: 1001,
  neutron_net_id: "net-456",
  neutron_subnet_id: "subnet-789",
  created_at: "2024-01-15T10:30:00Z",
  updated_at: null,
}

const canonicalNavigation = {
  to: "/projects/$projectId/shared-file-system/share-networks/$shareNetworkId/subnets/$subnetId",
  params: { projectId: "proj-1", shareNetworkId: "sn-1", subnetId: "sub-123" },
}

const renderComponent = (subnets: ShareNetworkSubnetDetails[] = [mockSubnetFull], viaShareId?: string) =>
  render(
    <I18nProvider i18n={i18n}>
      <PortalProvider>
        <ShareNetworkSubnetsTable shareNetworkId="sn-1" viaShareId={viaShareId} subnets={subnets} />
      </PortalProvider>
    </I18nProvider>
  )

describe("ShareNetworkSubnetsTable", () => {
  beforeEach(() => {
    i18n.activate("en")
    mockNetworksAvailable.mockReturnValue(true)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it("renders the column headers in the correct order, with an empty one for the row menu", () => {
    renderComponent()

    const headers = screen.getAllByRole("columnheader")
    expect(headers).toHaveLength(9)
    expect(headers[0]).toHaveTextContent("Share Network Subnet ID")
    expect(headers[1]).toHaveTextContent("Neutron Network")
    expect(headers[2]).toHaveTextContent("Neutron Subnet")
    expect(headers[3]).toHaveTextContent("Availability Zone")
    expect(headers[4]).toHaveTextContent("CIDR")
    expect(headers[5]).toHaveTextContent("IP Version")
    expect(headers[6]).toHaveTextContent("Gateway")
    expect(headers[7]).toHaveTextContent("Network Type")
    expect(headers[8]).toHaveTextContent("")
  })

  it("shows the IDs, availability zone, CIDR, IP version, gateway and network type; the rest is on the detail page", () => {
    renderComponent()

    expect(screen.getByText("sub-123")).toBeInTheDocument()
    expect(screen.getByText("az1")).toBeInTheDocument()
    expect(screen.getByText("10.0.0.0/24")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("10.0.0.1")).toBeInTheDocument()
    expect(screen.getByText("vxlan")).toBeInTheDocument()
    expect(screen.queryByText("1500")).not.toBeInTheDocument()
    expect(screen.queryByText("1001")).not.toBeInTheDocument()
    expect(screen.getByText("net-456")).toBeInTheDocument()
    expect(screen.getByText("subnet-789")).toBeInTheDocument()
  })

  it("shows the Neutron network and subnet as name with the ID beneath, the network name linked", () => {
    renderComponent([{ ...mockSubnetFull, neutron_net_name: "demo-private", neutron_subnet_name: "demo-private-v4" }])

    const link = screen.getByRole("link", { name: "demo-private" })
    expect(link).toHaveAttribute("href", "/projects/proj-1/network/networks/net-456")
    expect(screen.getByText("net-456")).toBeInTheDocument()
    expect(screen.getByText("demo-private-v4")).toBeInTheDocument()
    expect(screen.getByText("subnet-789")).toBeInTheDocument()
    expect(screen.getAllByRole("link")).toHaveLength(1)
  })

  it("shows only the IDs when the names are not resolved", () => {
    renderComponent([{ ...mockSubnetFull, neutron_net_name: null, neutron_subnet_name: null }])

    expect(screen.getByRole("link", { name: "net-456" })).toBeInTheDocument()
    expect(screen.getByText("subnet-789")).toBeInTheDocument()
    expect(screen.queryByText("demo-private")).not.toBeInTheDocument()
  })

  it("does not link the Neutron network when the Networks scope is unavailable", () => {
    mockNetworksAvailable.mockReturnValue(false)
    renderComponent([{ ...mockSubnetFull, neutron_net_name: "demo-private" }])

    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByText("demo-private")).toBeInTheDocument()
    expect(screen.getByText("net-456")).toBeInTheDocument()
  })

  it("does not navigate to the subnet when the Neutron network link is clicked", async () => {
    const user = userEvent.setup()
    renderComponent([{ ...mockSubnetFull, neutron_net_name: "demo-private" }])

    await user.click(screen.getByRole("link", { name: "demo-private" }))

    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it("shows - - for missing Neutron IDs", () => {
    renderComponent([{ id: "sub-123" }])

    const cells = screen.getAllByRole("gridcell")
    expect(cells[1]).toHaveTextContent("- -")
    expect(cells[2]).toHaveTextContent("- -")
  })

  it("renders - - for missing fields", () => {
    renderComponent([{}])

    const cells = screen.getAllByRole("gridcell").slice(0, 8)
    cells.forEach((cell) => {
      expect(cell).toHaveTextContent("- -")
    })
  })

  it("renders empty state when no subnets", () => {
    renderComponent([])

    expect(screen.getByText("No Subnets")).toBeInTheDocument()
    expect(screen.getByText("This share network has no subnets.")).toBeInTheDocument()
  })

  it("navigates to the subnet detail under this share network when the row is clicked", async () => {
    const user = userEvent.setup()
    renderComponent()

    await user.click(screen.getByText("az1"))

    expect(mockNavigate).toHaveBeenCalledWith(canonicalNavigation)
  })

  it("navigates under the share when the share network was opened from a share", async () => {
    const user = userEvent.setup()
    renderComponent([mockSubnetFull], "share-9")

    await user.click(screen.getByText("az1"))

    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/projects/$projectId/shared-file-system/shares/$shareId/share-network/$shareNetworkId/subnets/$subnetId",
      params: { projectId: "proj-1", shareId: "share-9", shareNetworkId: "sn-1", subnetId: "sub-123" },
    })
  })

  it("has a row menu with exactly one item, Show Details, that opens the subnet detail", async () => {
    const user = userEvent.setup()
    renderComponent()

    const buttons = screen.getByTestId("share-network-subnet-row-sub-123").querySelectorAll("button")
    await user.click(buttons[buttons.length - 1])
    expect(mockNavigate).not.toHaveBeenCalled()

    const menuItems = await screen.findAllByRole("menuitem")
    expect(menuItems).toHaveLength(1)
    expect(menuItems[0]).toHaveTextContent("Show Details")

    await user.click(menuItems[0])
    expect(mockNavigate).toHaveBeenCalledTimes(1)
    expect(mockNavigate).toHaveBeenCalledWith(canonicalNavigation)
  })

  it("leaves a subnet without an ID (legacy shape) unclickable and without a menu", async () => {
    const user = userEvent.setup()
    renderComponent([{ availability_zone: "az2" }])

    const row = screen.getByTestId("share-network-subnet-row-no-id")
    expect(within(row).queryByRole("button")).not.toBeInTheDocument()

    await user.click(screen.getByText("az2"))
    expect(mockNavigate).not.toHaveBeenCalled()
  })
})
